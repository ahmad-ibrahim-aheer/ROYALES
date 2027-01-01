"use server";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { and, eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { cartItems, getDb, likes, orders, products, shares, users, views } from "@/db";
import { actionUser, clientIp, getUser } from "@/lib/auth";
import { cartOwner, newGuest, oneLine, ownedBy } from "@/lib/cart-owner";
import { listProducts } from "@/lib/catalog";
import { choiceProblem } from "@/lib/choice";
import { siteUrl } from "@/lib/changed";
import { moveOrder, placeOrder } from "@/lib/checkout";
import { UserError } from "@/lib/errors";
import { f, parse, parseAsync, safe } from "@/lib/form";
import { gatewayConfig, startPayment } from "@/lib/jazzcash";
import { mailOrder } from "@/lib/order-mail";
import { allow } from "@/lib/rate";
import { getSettings } from "@/lib/settings";
import { isTransfer, statusLabel, stockState } from "@/lib/format";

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

/** Adds an item. "Buy now" (extra) goes on to the checkout, and does not add again what is already in the cart. */
export const addToCart = safe(async (fd) => {
  const v = parse(z.object({ productId: f.id, size: f.optional("Size", 20), colour: f.optional("Colour", 30), material: f.optional("Material", 40), stitched: z.string().optional(), tailor: f.optional("Tailor", 60), qty: f.int("Quantity", 1, 20), extra: z.string().optional() }), fd);
  if (!(await allow("cart", await clientIp(), 600, 3600))) throw new UserError("Too many changes in a short time. Try again later.");
  const p = await visible(v.productId);
  const db = await getDb();
  const { colour, material } = v, sewn = v.stitched === "yes";
  const choice = { colour, material, size: p.stitch && !sewn ? "" : v.size, tailor: sewn ? v.tailor : "" };
  const problem = choiceProblem(p, choice, await getSettings()) ?? (sewn && !v.tailor ? "Choose a tailor." : undefined);
  if (problem) throw new UserError(problem);
  // A visitor fills a cart without an account. They log in when they check out.
  const owner = (await cartOwner(await getUser())) ?? (await newGuest());
  const mine = await db.select().from(cartItems).where(and(ownedBy(owner), eq(cartItems.productId, p.id), eq(cartItems.saved, false)));
  const have = mine.reduce((n, i) => n + i.qty, 0), same = mine.find((i) => i.size === choice.size && i.colour === colour && i.material === material && i.tailor === choice.tailor)?.qty ?? 0;
  const add = v.extra ? Math.max(0, v.qty - same) : v.qty;
  if (!p.preorder && p.stock < have + add) throw new UserError(p.stock === 0 ? "This item is sold out." : `Only ${p.stock} in stock${have ? `, and ${have} in your cart already` : ""}.`);
  const qty = Math.min(20, same + add);
  await db.insert(cartItems).values({ ...owner, productId: p.id, ...choice, qty })
    .onConflictDoUpdate({ target: oneLine(owner), set: { qty, saved: false } });
  revalidatePath("/", "layout");
  if (v.extra) redirect("/checkout");
  return { ok: stockState(p) === "Pre-order" ? "Added to your cart as a pre-order." : "Added to your cart.", hit: { event: "add_to_cart", value: p.final * v.qty, items: [{ id: p.id, name: p.name, qty: v.qty }] } };
});

export const updateCart = safe(async (fd) => {
  const owner = await cartOwner(await getUser());
  if (!owner) throw new UserError("This item is not in your cart any more.");
  const v = parse(z.object({ line: f.id, do: z.enum(["qty", "save", "back", "remove"]), qty: z.coerce.number().int().min(1).max(20).default(1) }), fd);
  const db = await getDb();
  const mine = and(ownedBy(owner), eq(cartItems.id, v.line));
  if (v.do === "remove") await db.delete(cartItems).where(mine);
  else if (v.do === "qty") {
    const [line] = await db.select().from(cartItems).where(mine);
    if (!line) throw new UserError("This item is not in your cart any more.");
    const p = await visible(line.productId);
    if (!p.preorder && v.qty > p.stock) throw new UserError(`Only ${p.stock} of ${p.name} in stock.`);
    await db.update(cartItems).set({ qty: v.qty }).where(mine);
  } else await db.update(cartItems).set({ saved: v.do === "save" }).where(mine);
  revalidatePath("/", "layout");
});

const payWay = z.enum(["cod", "jazzcash_transfer", "jazzcash_gateway", "bank_transfer"], "Choose how you want to pay.").refine(async (m) => m !== "bank_transfer" || !!(await getSettings()).bankAccount, "Bank transfer is not set up yet. Choose another way to pay.").refine((m) => m !== "jazzcash_gateway" || !!gatewayConfig(), "JazzCash online payment is not set up yet. Choose another way to pay.");
export const checkOut = safe(async (fd) => {
  const user = await actionUser();
  const v = await parseAsync(z.object({
    name: f.text("Name", 80), phone: f.phone, email: f.email, city: f.city, address: f.text("Address", 300, 10), note: f.optional("Note", 300),
    method: payWay, expectedTotal: z.coerce.number().int(),
  }), fd);
  if (!(await allow("order", user.id, 10, 3600))) throw new UserError("Too many orders in one hour. Try again later.");
  const db = await getDb();
  const { method, expectedTotal, ...delivery } = v;
  const order = await placeOrder(db, { userId: user.id, method, delivery, expectedTotal, settings: await getSettings() });
  after(() => mailOrder(order.id));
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
/** Checked again while saving, so a payment that arrives at the same moment is never lost. */
const notPaid = inArray(orders.paymentStatus, ["unpaid", "rejected"]);
/** The customer goes back and pays another way. Possible until the order is shipped, and never while a payment is being checked. */
export const changePayment = safe(async (fd) => {
  const order = await myOrder(fd), v = await parseAsync(z.object({ method: payWay }), fd);
  const done = await (await getDb()).update(orders).set({ paymentMethod: v.method, paymentStatus: "unpaid" })
    .where(and(eq(orders.id, order.id), inArray(orders.status, ["pending", "confirmed"]), notPaid)).returning({ id: orders.id });
  if (!done.length) throw new UserError("The payment of this order can no longer be changed. Contact the shop.");
  revalidatePath("/", "layout");
  return { ok: `You now pay with: ${statusLabel[v.method]}.` };
});
export const sendTransferId = safe(async (fd) => {
  const order = await myOrder(fd);
  const { transferId } = parse(z.object({ transferId: z.string().trim().regex(/^[A-Za-z0-9-]{6,30}$/, "Enter the transaction ID from the SMS or the app.") }), fd);
  if (!isTransfer(order.paymentMethod) || order.status === "cancelled" || !["unpaid", "rejected"].includes(order.paymentStatus))
    throw new UserError("This order does not need a transaction ID.");
  const db = await getDb();
  const [used] = await db.select({ id: orders.id }).from(orders).where(eq(orders.transferId, transferId));
  if (used && used.id !== order.id) throw new UserError("This transaction ID was already used.");
  await db.update(orders).set({ transferId, paymentStatus: "submitted" }).where(and(eq(orders.id, order.id), eq(orders.paymentMethod, order.paymentMethod), notPaid));
  revalidatePath("/", "layout");
  return { ok: "Thank you. We will check the payment." };
});
export const cancelMyOrder = safe(async (fd) => {
  const order = await myOrder(fd);
  if (order.status !== "pending" || !["unpaid", "rejected"].includes(order.paymentStatus)) throw new UserError("This order can no longer be cancelled here. Contact the shop.");
  await moveOrder(await getDb(), order.id, "cancelled");
  after(() => mailOrder(order.id));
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
