import { eq, getTableColumns } from "drizzle-orm";
import { customerHandlers, users, type DB } from "@/db";

/** Who looks after a customer, if anybody does. */
export async function handlerOf(db: DB, customerId: string) {
  const [h] = await db.select({ ...getTableColumns(customerHandlers), name: users.name }).from(customerHandlers).innerJoin(users, eq(users.id, customerHandlers.staffId)).where(eq(customerHandlers.customerId, customerId));
  return h;
}
/** Marks a customer as looked after by this person. Without `take`, whoever was first stays. Returns true when something changed. */
export async function claim(db: DB, customerId: string, staffId: string, take = false) {
  const add = db.insert(customerHandlers).values({ customerId, staffId });
  return !!(await (take ? add.onConflictDoUpdate({ target: customerHandlers.customerId, set: { staffId, since: new Date() } }) : add.onConflictDoNothing()).returning()).length;
}
