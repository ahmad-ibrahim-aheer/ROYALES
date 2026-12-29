import { randomInt } from "node:crypto";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { cartItems, categories, orderItems, orders, products, type DB } from "@/db";
import { finalPrice, isVisible } from "./catalog";
import { choiceProblem, tailoring } from "./choice";
import { UserError } from "./errors";
import { shippingFor, type Settings } from "./settings";

export type Delivery = { name: string; phone: string; city: string; address: string; note: string; email?: string };
type Method = (typeof orders.$inferInsert)["paymentMethod"];

/** Short, unguessable order number such as RY-7K3M9QXT. */
const orderNumber = () => "RY-" + Array.from({ length: 8 }, () => "23456789ABCDEFGHJKMNPQRSTVWXYZ"[randomInt(30)]).join("");

/**
 * Turns the cart into an order in one transaction. Prices, stock and totals are read from the
 * database, never from the browser. `expectedTotal` is only used to notice that a price changed.
 */
export async function placeOrder(db: DB, o: { userId: string; method: Method; delivery: Delivery; expectedTotal: number; settings: Settings }) {
  return db.transaction(async (tx) => {
    // Taking the cart rows first means a double click can never create two orders.
    const lines = await tx.delete(cartItems).where(and(eq(cartItems.userId, o.userId), eq(cartItems.saved, false))).returning();
    if (!lines.length) throw new UserError("Your cart is empty.");
    lines.sort((a, b) => a.productId - b.productId);
    const items = await tx.select({ id: products.id, name: products.name, price: finalPrice, sizes: products.sizes, colours: products.colours, materials: products.materials, stitch: products.stitch, preorder: products.preorder })
      .from(products).innerJoin(categories, eq(categories.id, products.categoryId))
      .where(and(inArray(products.id, lines.map((l) => l.productId)), isVisible)).orderBy(asc(products.id));
    let subtotal = 0;
    const rows: Omit<typeof orderItems.$inferInsert, "orderId">[] = [];
    for (const line of lines) {
      const item = items.find((i) => i.id === line.productId);
      if (!item) throw new UserError("An item in your cart is no longer sold. Remove it and try again.");
      if (choiceProblem(item, line, o.settings)) throw new UserError(`${item.name} is no longer sold the way you chose it. Remove it and choose again.`);
      const stitching = tailoring(line, o.settings);
      const taken = await tx.update(products).set({ stock: sql`${products.stock} - ${line.qty}` })
        .where(and(eq(products.id, line.productId), sql`${products.stock} >= ${line.qty}`)).returning({ id: products.id });
      if (!taken.length && !item.preorder) throw new UserError(`There is not enough stock of ${item.name}. Lower the quantity and try again.`);
      subtotal += (item.price + stitching) * line.qty;
      rows.push({ productId: item.id, name: item.name, size: line.size, colour: line.colour, material: line.material, tailor: line.tailor, unitPrice: item.price, stitching, qty: line.qty, preorder: !taken.length });
    }
    const shipping = shippingFor(subtotal, o.settings);
    const total = subtotal + shipping;
    if (total !== o.expectedTotal) throw new UserError("A price changed while you were checking out. Reload the page to see the new total.");
    const [order] = await tx.insert(orders).values({
      publicId: orderNumber(), userId: o.userId, paymentMethod: o.method, subtotal, shipping, total, ...o.delivery,
    }).returning();
    await tx.insert(orderItems).values(rows.map((r) => ({ ...r, orderId: order.id })));
    return order;
  });
}

const next: Record<string, string[]> = {
  pending: ["confirmed", "cancelled"], confirmed: ["shipped", "cancelled"], shipped: ["delivered", "cancelled"], delivered: [], cancelled: [],
};
export const nextStatuses = (status: string) => next[status] ?? [];

/** Moves an order forward. Cancelling puts the stock back, exactly once. */
export async function moveOrder(db: DB, id: number, to: (typeof orders.$inferSelect)["status"], extra: Partial<typeof orders.$inferInsert> = {}) {
  return db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, id)).for("update");
    if (!order) throw new UserError("Order not found.");
    if (!nextStatuses(order.status).includes(to)) throw new UserError(`This order is already ${order.status}.`);
    if (to === "cancelled") {
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id)).orderBy(asc(orderItems.productId));
      for (const i of items) if (i.productId && !i.preorder) await tx.update(products).set({ stock: sql`${products.stock} + ${i.qty}` }).where(eq(products.id, i.productId));
    }
    // Cash is collected at the door, so a delivered cash order is a paid order.
    const paid = to === "delivered" && order.paymentMethod === "cod" ? { paymentStatus: "paid" as const } : {};
    await tx.update(orders).set({ ...extra, status: to, ...paid }).where(eq(orders.id, id));
    return order;
  });
}
