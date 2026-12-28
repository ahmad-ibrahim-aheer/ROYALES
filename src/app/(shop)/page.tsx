import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Window } from "@/components/art";
import { Masjid } from "@/components/masjid";
import { PostCard } from "@/components/post";
import { ProductGrid } from "@/components/ui";
import { getDb, posts } from "@/db";
import { getUser } from "@/lib/auth";
import { listProducts, listShelves } from "@/lib/catalog";
import { plural } from "@/lib/format";
import { likedIds } from "@/lib/mine";

export default async function Home() {
  const db = await getDb();
  const [user, items, shelves, liked, news] = await Promise.all([getUser(), listProducts({ limit: 9 }), listShelves(), likedIds(),
    db.select().from(posts).where(eq(posts.published, true)).orderBy(desc(posts.publishedAt)).limit(2)]);
  return <div>
    <section className="hero"><div className="hero-in"><Masjid />
      <div className="hero-t"><h1>{user ? `Welcome back, ${user.name.split(" ")[0]}` : "Dressed from morning to night"}</h1><p>Choose your cloth and colour, and have it stitched by our tailors</p><Link className="btn" href="/shop">Shop the collection</Link></div></div></section>
    <div className="wrap" style={{ paddingBottom: "4rem" }}>
      {items.length > 0 && <section className="section"><div className="head"><h2 className="big">The collection</h2><Link href="/shop">See all items</Link></div><ProductGrid items={items} liked={liked} /></section>}
      {shelves.length > 1 && <section className="section reveal"><div className="head"><h2 className="big">Shop by category</h2></div><ul className="shelves">{shelves.map((c) => <li key={c.id}><Window art={c.art} imageId={c.imageId} colours={c.colours} name="" /><div className="shelf-t glass"><h3><Link href={`/shop?category=${c.slug}`}>{c.name}</Link></h3><span className="small">{plural(c.n, "item")}</span></div></li>)}</ul></section>}
      {news.length > 0 && <section className="section reveal"><div className="head"><h2>From the blog</h2><Link href="/blog">Read all posts</Link></div><ul className="duo">{news.map((p) => <PostCard key={p.id} p={p} />)}</ul></section>}
    </div>
  </div>;
}
