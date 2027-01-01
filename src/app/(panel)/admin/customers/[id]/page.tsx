import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { AccountActions } from "@/components/account-actions";
import { Handler } from "@/components/handler";
import { Status } from "@/components/ui";
import { cartItems, getDb, likes, orders, products, shares, users, views } from "@/db";
import { pageUser } from "@/lib/auth";
import { day, dayTime, rs } from "@/lib/format";
const List = ({ title, rows }: { title: string; rows: { id: number; name: string; note: string }[] }) => <section className="box stack"><h2>{title}</h2>{rows.length ? <table><tbody>{rows.map((r, i) => <tr key={i}><td><Link href={`/admin/products/${r.id}`}>{r.name}</Link></td><td className="r muted">{r.note}</td></tr>)}</tbody></table> : <p className="muted">Nothing yet.</p>}</section>;
export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const me = await pageUser("staff"), admin = me.role === "admin";
  const id = z.uuid().safeParse((await params).id), db = await getDb();
  const [u] = id.success ? await db.select().from(users).where(and(eq(users.id, id.data), eq(users.role, "customer"))) : [];
  if (!u) notFound();
  const p = { id: products.id, name: products.name };
  const [o, l, v, s, c] = await Promise.all([db.select().from(orders).where(eq(orders.userId, u.id)).orderBy(desc(orders.id)).limit(50),
    db.select({ ...p, at: likes.createdAt }).from(likes).innerJoin(products, eq(products.id, likes.productId)).where(eq(likes.userId, u.id)).orderBy(desc(likes.createdAt)).limit(50),
    db.select({ ...p, at: views.createdAt }).from(views).innerJoin(products, eq(products.id, views.productId)).where(eq(views.userId, u.id)).orderBy(desc(views.createdAt)).limit(30),
    db.select({ ...p, channel: shares.channel, visits: shares.visits }).from(shares).innerJoin(products, eq(products.id, shares.productId)).where(eq(shares.userId, u.id)).orderBy(desc(shares.createdAt)).limit(30),
    db.select({ ...p, qty: cartItems.qty, saved: cartItems.saved }).from(cartItems).innerJoin(products, eq(products.id, cartItems.productId)).where(eq(cartItems.userId, u.id))]);
  return <div className="stack-lg"><div className="stack" style={{ gap: ".4rem" }}><Link className="small" href="/admin/customers">All customers</Link><h1>{u.name}</h1><p className="muted">{u.email}, {u.phone || "no phone"}, {u.city}. Joined {day(u.createdAt)}.</p></div>
    <Handler customerId={u.id} me={me} />
    <AccountActions id={u.id} name={u.name} disabled={u.disabled} remove={admin} />
    <section className="box stack"><h2>Orders</h2>{o.length ? <div className="scroll"><table><tbody>{o.map((x) => <tr key={x.id}><td><Link href={`/${me.role}/orders/${x.id}`}>{x.publicId}</Link></td><td>{day(x.createdAt)}</td><td><Status s={x.status} /></td>{admin && <td className="r">{rs(x.total)}</td>}</tr>)}</tbody></table></div> : <p className="muted">No orders yet.</p>}</section>
    <div className="duo"><List title="Likes" rows={l.map((x) => ({ ...x, note: day(x.at) }))} /><List title="Browsing history" rows={v.map((x) => ({ ...x, note: dayTime(x.at) }))} /><List title="Shares" rows={s.map((x) => ({ ...x, note: `${x.channel}, ${x.visits} visits` }))} /><List title="Cart" rows={c.map((x) => ({ ...x, note: x.saved ? "Saved for later" : `Quantity ${x.qty}` }))} /></div></div>;
}
