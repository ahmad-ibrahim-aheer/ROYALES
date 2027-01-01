"use server";
import { after } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb, orders, users } from "@/db";
import { actionUser, clientIp } from "@/lib/auth";
import { changed } from "@/lib/changed";
import { moveOrder } from "@/lib/checkout";
import { claim, handlerOf } from "@/lib/handler";
import { UserError } from "@/lib/errors";
import { f, parse, safe } from "@/lib/form";
import { statusLabel } from "@/lib/format";
import { mailOrder } from "@/lib/order-mail";
import { allow } from "@/lib/rate";

/* Orders are looked after by the admins and the staff. Every change is written to the activity log. */
export const handleCustomer = safe(async (fd) => {
  const me = await actionUser("staff"), v = parse(z.object({ id: f.uuid, take: f.check, quiet: f.check }), fd), db = await getDb();
  const [customer] = await db.select({ name: users.name }).from(users).where(eq(users.id, v.id));
  if (!customer) throw new UserError("Customer not found.");
  if (await claim(db, v.id, me.id, v.take)) await changed(me, `${v.take ? "Took over" : "Is handling"} customer ${customer.name}`);
  else if (!v.quiet) { const h = await handlerOf(db, v.id); if (h && h.staffId !== me.id) throw new UserError(`${h.name} is already handling this customer.`); }
  return null;
});
const tracking = { courier: f.optional("Courier", 40), trackingNumber: f.optional("Tracking number", 40) };
export const setOrderStatus = safe(async (fd) => {
  const me = await actionUser("staff"), v = parse(z.object({ id: f.id, to: z.enum(["confirmed", "shipped", "delivered", "cancelled"]), spoken: f.check, ...tracking }), fd), db = await getDb();
  const [o] = await db.select().from(orders).where(eq(orders.id, v.id));
  if (v.to === "confirmed" && o?.paymentMethod === "cod" && !v.spoken) throw new UserError("Contact the customer first, then tick the box.");
  const order = await moveOrder(db, v.id, v.to, v.to === "shipped" ? { courier: v.courier, trackingNumber: v.trackingNumber } : {});
  if (order.userId) await claim(db, order.userId, me.id);
  await changed(me, `Order ${order.publicId}: ${statusLabel[order.status]} to ${statusLabel[v.to]}`);
  after(() => mailOrder(v.id));
  return { ok: `Order is now ${statusLabel[v.to].toLowerCase()}.` };
});
export const saveTracking = safe(async (fd) => {
  const me = await actionUser("staff"), { id, ...v } = parse(z.object({ id: f.id, ...tracking }), fd);
  const [order] = await (await getDb()).update(orders).set(v).where(and(eq(orders.id, id), eq(orders.status, "shipped"))).returning();
  if (!order) throw new UserError("Only an order that is on its way has tracking.");
  await changed(me, `Order ${order.publicId}: changed the tracking number`);
  return { ok: "Saved." };
});
export const checkTransfer = safe(async (fd) => {
  const me = await actionUser("staff");
  const v = parse(z.object({ id: f.id, result: z.enum(["paid", "rejected"]) }), fd);
  const [order] = await (await getDb()).update(orders).set({ paymentStatus: v.result })
    .where(and(eq(orders.id, v.id), inArray(orders.paymentMethod, ["jazzcash_transfer", "bank_transfer"]), eq(orders.paymentStatus, "submitted"))).returning();
  if (!order) throw new UserError("There is no payment to check on this order.");
  if (order.userId) await claim(await getDb(), order.userId, me.id);
  await changed(me, `Order ${order.publicId}: transfer ${order.transferId} marked ${statusLabel[v.result].toLowerCase()}`);
  return { ok: v.result === "paid" ? "Payment confirmed." : "Marked as not found. The customer can send the ID again." };
});
export const mailAgain = safe(async (fd) => {
  const me = await actionUser("staff"), id = f.id.parse(fd.get("id"));
  if (!(await allow("mail", me.id, 30, 3600))) throw new UserError("Too many emails in one hour. Try again later.");
  const result = await mailOrder(id); await changed(me, `Sent the email of order number ${id} again`);
  if (result !== "sent") throw new UserError(result === "failed" ? "The email was not sent. The reason is in the list." : "There is no email to send.");
  return { ok: "Email sent." };
});

export type Tracked = { error?: string; order?: { number: string; status: string; courier: string; tracking: string } } | null;
/** Anyone with the order number and its mobile number can see where an order is, and nothing else about it. */
export async function trackOrder(_: Tracked, fd: FormData): Promise<Tracked> {
  try {
    if (!(await allow("track", await clientIp(), 20, 600))) throw new UserError("Too many tries. Wait a few minutes.");
    const v = parse(z.object({ order: f.text("Order number", 20).transform((s) => s.toUpperCase()), phone: f.phone }), fd);
    const [o] = await (await getDb()).select().from(orders).where(and(eq(orders.publicId, v.order), eq(orders.phone, v.phone)));
    if (!o) throw new UserError("We did not find this order. Check the order number and the mobile number.");
    return { order: { number: o.publicId, status: o.status, courier: o.courier, tracking: o.trackingNumber } };
  } catch (e) { if (e instanceof UserError) return { error: e.message }; throw e; }
}
