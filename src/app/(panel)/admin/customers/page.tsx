import Link from "next/link";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { Empty } from "@/components/ui";
import { HandledBy } from "@/components/handler";
import { customerHandlers, getDb, users } from "@/db";
import { pageUser } from "@/lib/auth";
import { day, rs } from "@/lib/format";
export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await pageUser("staff"), admin = me.role === "admin";
  const raw = (await searchParams).q, q = typeof raw === "string" ? raw.slice(0, 80) : "", like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const n = (t: string) => sql<number>`(select count(*) from ${sql.raw(t)} x where x.user_id = "users"."id")`.mapWith(Number);
  const team = alias(users, "team");
  const rows = await (await getDb()).select({ handler: team.id, handlerName: team.name, id: users.id, name: users.name, email: users.email, city: users.city, disabled: users.disabled, createdAt: users.createdAt, likes: n("likes"), views: n("views"), shares: n("shares"), orders: n("orders"), spent: sql<number>`(select coalesce(sum(total), 0) from orders x where x.user_id = "users"."id" and x.status <> 'cancelled')`.mapWith(Number) }).from(users).leftJoin(customerHandlers, eq(customerHandlers.customerId, users.id)).leftJoin(team, eq(team.id, customerHandlers.staffId))
    .where(and(eq(users.role, "customer"), q ? or(ilike(users.name, like), ilike(users.email, like), ilike(users.city, like), ilike(users.phone, like)) : undefined)).orderBy(desc(users.createdAt)).limit(300);
  return <div className="stack-lg"><div className="row between"><h1>Customers</h1><form role="search"><input type="search" name="q" defaultValue={q} placeholder="Name, email or city" aria-label="Search customers" /></form></div>
    {rows.length ? <div className="scroll"><table><thead><tr><th>Name</th><th>City</th><th>Handled by</th><th>Joined</th><th className="r">Views</th><th className="r">Likes</th><th className="r">Shares</th><th className="r">Orders</th>{admin && <th className="r">Order value</th>}</tr></thead><tbody>{rows.map((u) => <tr key={u.id}><td><Link href={`/admin/customers/${u.id}`}>{u.name}</Link> {u.disabled && <span className="status bad">Blocked</span>}<br /><span className="small muted">{u.email}</span></td><td>{u.city}</td><td><HandledBy id={u.handler} name={u.handlerName} me={me} /></td><td>{day(u.createdAt)}</td><td className="r">{u.views}</td><td className="r">{u.likes}</td><td className="r">{u.shares}</td><td className="r">{u.orders}</td>{admin && <td className="r">{rs(u.spent)}</td>}</tr>)}</tbody></table></div> : <Empty text="No customers found." />}</div>;
}
