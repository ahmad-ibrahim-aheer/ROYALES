import { Liquid } from "@/components/liquid";
import Link from "next/link";
import { and, desc, eq, ne } from "drizzle-orm";
import { Empty, Status } from "@/components/ui";
import { getDb, orders } from "@/db";
import { pageUser } from "@/lib/auth";
import { dayTime, rs, statusLabel } from "@/lib/format";
const views = ["all", "pending", "submitted", "confirmed", "shipped", "delivered", "cancelled"] as const;
export default async function Orders({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  await pageUser("admin");
  const asked = (await searchParams).show, show = views.find((v) => v === asked) ?? "all";
  const rows = await (await getDb()).select().from(orders).where(show === "all" ? undefined : show === "submitted" ? and(eq(orders.paymentStatus, "submitted"), ne(orders.status, "cancelled")) : eq(orders.status, show)).orderBy(desc(orders.id)).limit(300);
  return <div className="stack-lg"><h1>Orders</h1><Liquid className="filters" label="Show">{views.map((v) => <Link key={v} href={`/admin/orders?show=${v}`} aria-current={v === show ? "true" : undefined}>{v === "all" ? "All" : v === "submitted" ? "Payments to check" : statusLabel[v]}</Link>)}</Liquid>
    {rows.length ? <div className="scroll"><table><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>City</th><th>Status</th><th>Payment</th><th className="r">Total</th></tr></thead><tbody>{rows.map((o) => <tr key={o.id}><td><Link href={`/admin/orders/${o.id}`}>{o.publicId}</Link></td><td>{dayTime(o.createdAt)}</td><td>{o.name}</td><td>{o.city}</td><td><Status s={o.status} /></td><td><Status s={o.paymentStatus} /></td><td className="r">{rs(o.total)}</td></tr>)}</tbody></table></div> : <Empty text="No orders here." />}</div>;
}
