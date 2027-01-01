import "server-only";
import { eq } from "drizzle-orm";
import { getDb, orderEmails, orderItems, orders, users } from "@/db";
import { siteUrl } from "./changed";
import { letter } from "./letters";
import { getSettings } from "./settings";
import { mailbox, sendMail } from "./smtp";

/** Emails the customer about the state the order is in now, and notes for the staff if it worked. Never throws: an order must not fail because of an email. */
export async function mailOrder(id: number) {
  if (!mailbox()) return "off" as const;
  const db = await getDb(), [row] = await db.select({ o: orders, login: users.email }).from(orders).leftJoin(users, eq(users.id, orders.userId)).where(eq(orders.id, id)); if (!row) return "none" as const;
  const [items, s] = await Promise.all([db.select().from(orderItems).where(eq(orderItems.orderId, id)), getSettings()]), l = letter(row.o, items, s, siteUrl()), to = row.o.email || row.login; if (!l || !to) return "none" as const;
  const error = await sendMail({ ...l, to, from: s.businessName, replyTo: s.contactEmail || undefined }).then(() => "", (e: Error) => e.message.slice(0, 200) || "Unknown problem");
  await db.insert(orderEmails).values({ orderId: id, status: row.o.status, error });
  return error ? ("failed" as const) : ("sent" as const);
}
