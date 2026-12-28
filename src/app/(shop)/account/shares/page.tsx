import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Empty } from "@/components/ui";
import { getDb, products, shares } from "@/db";
import { pageUser } from "@/lib/auth";
import { dayTime } from "@/lib/format";
export default async function Shares() {
  const user = await pageUser("customer", "/account/shares");
  const rows = await (await getDb()).select({ s: shares, name: products.name, slug: products.slug }).from(shares).innerJoin(products, eq(products.id, shares.productId)).where(eq(shares.userId, user.id)).orderBy(desc(shares.createdAt)).limit(200);
  return <div className="stack-lg"><h1>Items you shared</h1>{rows.length ? <div className="scroll"><table><thead><tr><th>Item</th><th>Shared on</th><th>Date</th><th className="r">Visits from your link</th></tr></thead><tbody>{rows.map((r) => <tr key={r.s.code}><td><Link href={`/p/${r.slug}`}>{r.name}</Link></td><td>{r.s.channel}</td><td>{dayTime(r.s.createdAt)}</td><td className="r">{r.s.visits}</td></tr>)}</tbody></table></div>
    : <Empty text="Share an item from its page and see how many people open your link." href="/shop" action="Go to the shop" />}</div>;
}
