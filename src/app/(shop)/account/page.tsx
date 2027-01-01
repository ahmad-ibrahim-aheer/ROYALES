import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { logOut } from "@/app/actions/auth";
import { LogOutButton } from "@/components/client";
import { OrderList } from "@/components/orders";
import { getDb, likes, orders, shares } from "@/db";
import { pageUser } from "@/lib/auth";
import { getCart } from "@/lib/mine";
export default async function Account() {
  const user = await pageUser(), db = await getDb();
  const [recent, cart, nLikes, nShares, nOrders] = await Promise.all([db.select().from(orders).where(eq(orders.userId, user.id)).orderBy(desc(orders.id)).limit(3), getCart({ userId: user.id }), db.$count(likes, eq(likes.userId, user.id)), db.$count(shares, eq(shares.userId, user.id)), db.$count(orders, eq(orders.userId, user.id))]);
  return <div className="stack-lg"><div className="row between"><h1>Hello, {user.name.split(" ")[0]}</h1><form action={logOut}><LogOutButton className="btn line sm" /></form></div>
    <dl className="tiles">{[["Orders", nOrders, "/account/orders"], ["In your cart", cart.items.length, "/cart"], ["Saved for later", cart.saved.length, "/cart"], ["Likes", nLikes, "/account/likes"], ["Shares", nShares, "/account/shares"]].map(([l, n, h]) => <div key={l}><dt><Link href={String(h)}>{l}</Link></dt><dd>{n}</dd></div>)}</dl>
    <section><div className="head"><h2>Latest orders</h2></div><OrderList rows={recent} /></section></div>;
}
