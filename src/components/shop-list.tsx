import Link from "next/link";
import { listCategories, listProducts, type Sort } from "@/lib/catalog";
import { likedIds } from "@/lib/mine";
import { Liquid } from "./liquid";
import { Empty, ProductGrid } from "./ui";

type Q = { category?: string; q?: string; sort?: string; page?: string };
const sorts: [Sort, string][] = [["popular", "Most liked"], ["new", "Newest"], ["low", "Lowest price"], ["high", "Highest price"]];
const one = (v: unknown) => (typeof v === "string" ? v.slice(0, 80) : undefined);
const PAGE = 24;

export async function ShopList({ query, sale }: { query: Q; sale?: boolean }) {
  const category = one(query.category), q = one(query.q)?.trim() || undefined;
  const sort = sorts.find(([s]) => s === query.sort)?.[0] ?? "popular";
  const page = Math.min(500, Math.max(1, Math.floor(Number(query.page)) || 1));
  const [found, cats, liked] = await Promise.all([listProducts({ category, q, sort, sale, limit: PAGE + 1, offset: (page - 1) * PAGE }), listCategories(), likedIds()]);
  const items = found.slice(0, PAGE);
  const url = (change: Q) => {
    const all = { category, q, sort: sort === "popular" ? undefined : sort, ...change };
    const p = new URLSearchParams(Object.entries(all).filter(([, v]) => v) as [string, string][]);
    return `${sale ? "/sale" : "/shop"}${p.size ? `?${p}` : ""}`;
  };
  const current = cats.find((c) => c.slug === category);
  return <div className="wrap page stack-lg" style={{ gap: "1.5rem" }}>
    <div className="stack" style={{ gap: ".4rem" }}><h1>{q ? `Results for “${q}”` : current ? current.name : sale ? "On sale now" : "All items"}</h1>{current?.description && <p className="muted">{current.description}</p>}</div>
    <div className="row between">
      <div className="rail lens"><Liquid className="filters" label="Categories"><Link href={url({ category: undefined })} aria-current={!category ? "true" : undefined}>All</Link>
        {cats.map((c) => <Link key={c.id} href={url({ category: c.slug })} aria-current={c.slug === category ? "true" : undefined}>{c.name}</Link>)}</Liquid></div>
      <div className="rail lens"><Liquid className="filters small" label="Sort">{sorts.map(([s, label]) => <Link key={s} href={url({ sort: s })} aria-current={s === sort ? "true" : undefined}>{label}</Link>)}</Liquid></div>
    </div>
    {items.length ? <ProductGrid items={items} liked={liked} /> : <Empty text={q ? "No items match your search. Try a shorter word." : sale ? "Nothing is on sale right now." : "No items here yet."} href="/shop" action="See all items" />}
    {(page > 1 || found.length > PAGE) && <nav className="row" aria-label="Pages">{page > 1 && <Link className="btn line" href={url({ page: String(page - 1) })}>Previous page</Link>}{found.length > PAGE && <Link className="btn line" href={url({ page: String(page + 1) })}>Next page</Link>}</nav>}
  </div>;
}
