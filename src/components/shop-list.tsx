import Link from "next/link";
import { listCategories, listProducts, shopColours, type Sort } from "@/lib/catalog";
import { inFront, matching } from "@/lib/colours";
import type { Metadata } from "next";
import { collections, type Collection } from "@/lib/collections";
import { brief, trail } from "@/lib/seo";
import { Facts } from "./facts";
import { likedIds } from "@/lib/mine";
import { Icon } from "./icons";
import { Liquid } from "./liquid";
import { Empty, ProductGrid } from "./ui";

type Q = { category?: string; q?: string; colour?: string; sort?: string; page?: string };
const sorts: [Sort, string][] = [["popular", "Most liked"], ["new", "Newest"], ["low", "Lowest price"], ["high", "Highest price"]];
const one = (v: unknown) => (typeof v === "string" ? v.slice(0, 80) : undefined);
const PAGE = 24;

/** Every category is a page of its own for Google. Sorting shows the same items, and searches are not pages to list. */
export async function shopMeta(query: Q): Promise<Metadata> {
  const slug = one(query.category), c = slug && (await listCategories()).find((x) => x.slug === slug), page = Math.floor(Number(query.page)) || 1;
  const path = new URLSearchParams({ ...(c && { category: c.slug }), ...(page > 1 && { page: String(page) }) });
  return {
    title: c ? `${c.name} for men in Pakistan` : "Men's wear and cloth online in Pakistan",
    description: brief(c ? c.description || `${c.name} for men` : "Shop men's wear and unstitched cloth online at Royale", "Delivery to Sargodha, all of Punjab and all over Pakistan"),
    ...(one(query.q)?.trim() || one(query.colour)?.trim() || (slug && !c) ? { robots: { index: false } } : { alternates: { canonical: `/shop${path.size ? `?${path}` : ""}` } }),
  };
}
export async function ShopList({ query, sale, collection }: { query: Q; sale?: boolean; collection?: Collection }) {
  const category = one(query.category), q = one(query.q)?.trim() || undefined, colour = one(query.colour)?.trim() || undefined;
  const colours = colour && matching(colour, await shopColours()).map((c) => c.name);
  const sort = sorts.find(([s]) => s === query.sort)?.[0] ?? "popular";
  const page = Math.min(500, Math.max(1, Math.floor(Number(query.page)) || 1));
  const [found, cats, liked] = await Promise.all([listProducts({ category, q, colours: colours || undefined, sort, sale, where: collection?.where, limit: PAGE + 1, offset: (page - 1) * PAGE }), listCategories(), likedIds()]);
  const items = found.slice(0, PAGE).map((p) => (colours ? { ...p, colours: inFront(p.colours, colours) } : p));
  const url = (change: Q) => {
    const all = { category, q, colour, sort: sort === "popular" ? undefined : sort, ...change };
    const p = new URLSearchParams(Object.entries(all).filter(([, v]) => v) as [string, string][]);
    return `/${collection?.slug ?? (sale ? "sale" : "shop")}${p.size ? `?${p}` : ""}`;
  };
  const current = cats.find((c) => c.slug === category);
  return <div className="wrap page stack-lg" style={{ gap: "1.5rem" }}>
    {current && !sale && <Facts data={trail(["Shop", "/shop"], [current.name, `/shop?category=${current.slug}`])} />}
    {collection && <Facts data={trail(["Shop", "/shop"], [collection.h1, `/${collection.slug}`])} />}
    <div className="stack" style={{ gap: ".4rem" }}><h1>{collection ? collection.h1 : q ? `Results for “${q}”` : current ? current.name : sale ? "On sale now" : "All items"}</h1>{colour && <div><Link className="btn line sm" href={url({ colour: undefined })} aria-label={`Remove colour ${colour}`}>Colour: {colour}<Icon name="x" size={16} /></Link></div>}{!q && !sale && <p className="muted">{collection ? `${collection.about}.` : current ? current.description : "Men's wear and unstitched cloth, delivered all over Pakistan"}</p>}</div>
    <div className="row between">
      <div className="rail lens">{collection ? <Liquid className="filters" label="Cloth">{collections.map((c) => <Link key={c.slug} href={`/${c.slug}`} aria-current={c === collection ? "true" : undefined}>{c.label.replace("Men's ", "").replace(/^./, (x) => x.toUpperCase())}</Link>)}</Liquid> : <Liquid className="filters" label="Categories"><Link href={url({ category: undefined })} aria-current={!category ? "true" : undefined}>All</Link>
        {cats.map((c) => <Link key={c.id} href={url({ category: c.slug })} aria-current={c.slug === category ? "true" : undefined}>{c.name}</Link>)}</Liquid>}</div>
      <div className="rail lens"><Liquid className="filters small" label="Sort">{sorts.map(([s, label]) => <Link key={s} href={url({ sort: s })} aria-current={s === sort ? "true" : undefined}>{label}</Link>)}</Liquid></div>
    </div>
    {items.length ? <ProductGrid items={items} liked={liked} top /> : <Empty text={colour ? "No items in this colour. Try another one." : q ? "No items match your search. Try a shorter word." : sale ? "Nothing is on sale right now." : collection ? "New cloth is on its way. See what we have now." : "No items here yet."} href="/shop" action="See all items" />}
    {(page > 1 || found.length > PAGE) && <nav className="row" aria-label="Pages">{page > 1 && <Link className="btn line" href={url({ page: String(page - 1) })}>Previous page</Link>}{found.length > PAGE && <Link className="btn line" href={url({ page: String(page + 1) })}>Next page</Link>}</nav>}
  </div>;
}
