"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { cartItems, getDb, likes, orders, shares, users, views } from "@/db";
import { actionUser, getUser } from "@/lib/auth";
import { listProducts } from "@/lib/catalog";
import { choiceProblem } from "@/lib/choice";
import { siteUrl } from "@/lib/changed";
import { moveOrder, placeOrder } from "@/lib/checkout";
import { UserError } from "@/lib/errors";
import { f, parse, safe } from "@/lib/form";
import { gatewayConfig, startPayment } from "@/lib/jazzcash";
import { allow } from "@/lib/rate";
import { getSettings } from "@/lib/settings";
import { products } from "@/db";

async function visible(id: number) {
  const [p] = await listProducts({ where: eq(products.id, id), limit: 1 });
  if (!p) throw new UserError("This item is no longer sold.");
  return p;
}

export async function toggleLike(productId: number): Promise<{ liked: boolean } | { login: true }> {
  const user = await getUser();
  if (!user) return { login: true };
  const id = f.id.parse(productId);
  const db = await getDb();
  const gone = await db.delete(likes).where(and(eq(likes.userId, user.id), eq(likes.productId, id))).returning();
  if (!gone.length) {
    await visible(id);
    await db.insert(likes).values({ userId: user.id, productId: id }).onConflictDoNothing();
  }
  revalidatePath("/", "layout");
  return { liked: !gone.length };
}

export const addToCart = safe(async (fd) => {
  const v = parse(z.object({ productId: f.id, size: f.optional("Size", 20), colour: f.optional("Colour", 30), material: f.optional("Material", 40), stitched: z.string().optional(), tailor: f.optional("Tailor", 60), qty: f.int("Quantity", 1, 20), next: z.string().default("/shop") }), fd);
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(v.next)}`);
  const p = await visible(v.productId);
  const db = await getDb();
  const { colour, material } = v, sewn = v.stitched === "yes";
  const choice = { colour, material, size: p.stitch && !sewn ? "" : v.size, tailor: sewn ? v.tailor : "" };
  const problem = choiceProblem(p, choice, await getSettings()) ?? (sewn && !v.tailor ? "Choose a tailor." : undefined);
  if (problem) throw new UserError(problem);
  const mine = await db.select().from(cartItems).where(and(eq(cartItems.userId, user.id), eq(cartItems.productId, p.id), eq(cartItems.saved, false)));
  const have = mine.reduce((n, i) => n + i.qty, 0), same = mine.find((i) => i.size === choice.size && i.colour === colour && i.material === material && i.tailor === choice.tailor)?.qty ?? 0;
  if (p.stock < have + v.qty) throw new UserError(p.stock === 0 ? "This item is sold out." : `Only ${p.stock} in stock${have ? `, and ${have} in your cart already` : ""}.`);
  const qty = Math.min(20, same + v.qty);
  await db.insert(cartItems).values({ userId: user.id, productId: p.id, ...choice, qty })
    .onConflictDoUpdate({ target: [cartItems.userId, cartItems.productId, cartItems.size, cartItems.colour, cartItems.material, cartItems.tailor], set: { qty, saved: false } });
  revalidatePath("/", "layout");
  return { ok: "Added to your cart." };
});

export const updateCart = safe(async (fd) => {
  const user = await actionUser();
  const v = parse(z.object({ line: f.id, do: z.enum(["qty", "save", "back", "remove"]), qty: z.coerce.number().int().min(1).max(20).default(1) }), fd);
  const db = await getDb();
  const mine = and(eq(cartItems.userId, user.id), eq(cartItems.id, v.line));
  if (v.do === "remove") await db.delete(cartItems).where(mine);
  else if (v.do === "qty") {
    const [line] = await db.select().from(cartItems).where(mine);
    if (!line) throw new UserError("This item is not in your cart any more.");
    const p = await visible(line.productId);
    if (v.qty > p.stock) throw new UserError(`Only ${p.stock} of ${p.name} in stock.`);
    await db.update(cartItems).set({ qty: v.qty }).where(mine);
  } else await db.update(cartItems).set({ saved: v.do === "save" }).where(mine);
  revalidatePath("/", "layout");
});

export const checkOut = safe(async (fd) => {
  const user = await actionUser();
  const v = parse(z.object({
    name: f.text("Name", 80), phone: f.phone, city: f.city, address: f.text("Address", 300, 10), note: f.optional("Note", 300),
    method: z.enum(["cod", "jazzcash_transfer", "jazzcash_gateway"], "Choose how you want to pay."), expectedTotal: z.coerce.number().int(),
  }), fd);
  if (v.method === "jazzcash_gateway" && !gatewayConfig()) throw new UserError("JazzCash online payment is not set up yet. Choose another way to pay.");
  if (!(await allow("order", user.id, 10, 3600))) throw new UserError("Too many orders in one hour. Try again later.");
  const db = await getDb();
  const { method, expectedTotal, ...delivery } = v;
  const order = await placeOrder(db, { userId: user.id, method, delivery, expectedTotal, settings: await getSettings() });
  if (!user.address) await db.update(users).set({ address: v.address, city: v.city }).where(eq(users.id, user.id));
  revalidatePath("/", "layout");
  redirect(`/account/orders/${order.publicId}?new=1`);
});

async function myOrder(fd: FormData) {
  const user = await actionUser();
  const [order] = await (await getDb()).select().from(orders).where(and(eq(orders.publicId, String(fd.get("order"))), eq(orders.userId, user.id)));
  if (!order) throw new UserError("Order not found.");
  return order;
}
export const sendTransferId = safe(async (fd) => {
  const order = await myOrder(fd);
  const { transferId } = parse(z.object({ transferId: z.string().trim().regex(/^[A-Za-z0-9]{8,20}$/, "Enter the transaction ID from the JazzCash SMS.") }), fd);
  if (order.paymentMethod !== "jazzcash_transfer" || order.status === "cancelled" || !["unpaid", "rejected"].includes(order.paymentStatus))
    throw new UserError("This order does not need a transaction ID.");
  const db = await getDb();
  const [used] = await db.select({ id: orders.id }).from(orders).where(eq(orders.transferId, transferId));
  if (used && used.id !== order.id) throw new UserError("This transaction ID was already used.");
  await db.update(orders).set({ transferId, paymentStatus: "submitted" }).where(eq(orders.id, order.id));
  revalidatePath("/", "layout");
  return { ok: "Thank you. We will check the payment." };
});
export const cancelMyOrder = safe(async (fd) => {
  const order = await myOrder(fd);
  if (order.status !== "pending" || !["unpaid", "rejected"].includes(order.paymentStatus)) throw new UserError("This order can no longer be cancelled here. Contact the shop.");
  await moveOrder(await getDb(), order.id, "cancelled");
  revalidatePath("/", "layout");
  return { ok: "Order cancelled." };
});
export async function beginGateway(publicId: string) {
  const fd = new FormData();
  fd.set("order", String(publicId));
  const order = await myOrder(fd);
  if (order.paymentMethod !== "jazzcash_gateway" || order.paymentStatus !== "unpaid" || order.status === "cancelled") return null;
  if (!(await allow("pay", order.userId, 15, 3600))) return null;
  return startPayment(await getDb(), order, `${siteUrl()}/api/payments/jazzcash`);
}

export async function recordShare(input: { code: string; productId: number; channel: string }) {
  const user = await getUser();
  if (!user) return;
  const v = z.object({ code: z.string().regex(/^[A-Za-z0-9_-]{11}$/), productId: f.id, channel: z.enum(["WhatsApp", "Facebook", "Copied link"]) }).parse(input);
  if (!(await allow("share", user.id, 60, 3600))) return;
  await visible(v.productId);
  await (await getDb()).insert(shares).values({ ...v, userId: user.id }).onConflictDoNothing();
}

export const clearHistory = safe(async (fd) => {
  const user = await actionUser();
  const one = fd.get("productId");
  // The view still counts in the shop's totals, but it is no longer linked to the customer.
  await (await getDb()).update(views).set({ userId: null })
    .where(and(eq(views.userId, user.id), one ? eq(views.productId, f.id.parse(one)) : sql`true`));
  revalidatePath("/", "layout");
  return { ok: "Browsing history cleared." };
});
