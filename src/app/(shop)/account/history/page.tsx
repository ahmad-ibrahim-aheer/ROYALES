import Link from "next/link";
import { desc, eq, max } from "drizzle-orm";
import { clearHistory } from "@/app/actions/shop";
import { Window } from "@/components/art";
import { ActionForm } from "@/components/client";
import { Empty } from "@/components/ui";
import { categories, getDb, products, views } from "@/db";
import { pageUser } from "@/lib/auth";
import { and } from "drizzle-orm";
import { isVisible } from "@/lib/catalog";
import { dayTime } from "@/lib/format";
export default async function History() {
  const user = await pageUser("customer", "/account/history"), last = max(views.createdAt);
  const rows = await (await getDb()).select({ id: products.id, slug: products.slug, name: products.name, art: products.art, imageId: products.imageId, colours: products.colours, last }).from(views)
    .innerJoin(products, eq(products.id, views.productId)).innerJoin(categories, eq(categories.id, products.categoryId)).where(and(eq(views.userId, user.id), isVisible)).groupBy(products.id).orderBy(desc(last)).limit(100);
  return <div className="stack-lg"><div className="row between"><h1>Browsing history</h1>{rows.length > 0 && <ActionForm action={clearHistory} submit="Clear all" kind="btn line sm" confirm="Clear your browsing history?" className="row" />}</div>
    {rows.length ? <ul className="lines">{rows.map((r) => <li key={r.id}><Window art={r.art} imageId={r.imageId} colours={r.colours} name={r.name} /><div className="grow"><h3><Link href={`/p/${r.slug}`}>{r.name}</Link></h3><p className="muted small">Viewed {r.last && dayTime(new Date(r.last))}</p></div><ActionForm action={clearHistory} submit="Remove" kind="link bad" className=""><input type="hidden" name="productId" value={r.id} /></ActionForm></li>)}</ul>
      : <Empty text="Items you look at will show here." href="/shop" action="Go to the shop" />}</div>;
}
