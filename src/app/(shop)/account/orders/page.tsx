import { desc, eq } from "drizzle-orm";
import { OrderList } from "@/components/orders";
import { getDb, orders } from "@/db";
import { pageUser } from "@/lib/auth";
export default async function Orders() {
  const user = await pageUser("customer", "/account/orders");
  const rows = await (await getDb()).select().from(orders).where(eq(orders.userId, user.id)).orderBy(desc(orders.id)).limit(200);
  return <div className="stack"><h1>Your orders</h1><OrderList rows={rows} /></div>;
}
