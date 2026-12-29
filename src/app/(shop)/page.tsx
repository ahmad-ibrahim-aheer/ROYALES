import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { Window } from "@/components/art";
import { Facts } from "@/components/facts";
import { Masjid } from "@/components/masjid";
import { PostCard } from "@/components/post";
import { ProductGrid } from "@/components/ui";
import { getDb, posts } from "@/db";
import { getUser } from "@/lib/auth";
import { listProducts, listShelves } from "@/lib/catalog";
import { siteUrl } from "@/lib/changed";
import { plural, rs, sizeList } from "@/lib/format";
import { likedIds } from "@/lib/mine";
import { getSettings } from "@/lib/settings";

export const metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const db = await getDb();
  const [s, user, items, shelves, liked, news] = await Promise.all([getSettings(), getUser(), listProducts({ limit: 9 }), listShelves(), likedIds(),
    db.select().from(posts).where(eq(posts.published, true)).orderBy(desc(posts.publishedAt)).limit(2)]);
  const url = siteUrl(), shop = { "@type": "OnlineStore", "@id": `${url}/#shop`, name: "Royale", alternateName: ["The Royales", "Royales"], url, logo: `${url}/brand/icon-512.png`, description: "Men's wear and unstitched cloth, with tailoring", areaServed: [{ "@type": "City", name: "Sargodha" }, { "@type": "State", name: "Punjab" }, { "@type": "Country", name: "Pakistan" }],
    ...(s.instagram && { sameAs: [`https://www.instagram.com/${s.instagram}`] }), ...(s.whatsapp && { contactPoint: { "@type": "ContactPoint", contactType: "customer service", telephone: `+92${s.whatsapp.slice(1)}` } }) };
  return <div>
    <Facts data={{ "@context": "https://schema.org", "@graph": [shop, { "@type": "WebSite", name: "Royale", alternateName: ["The Royales", "Royales"], url: `${url}/`, publisher: { "@id": shop["@id"] } }] }} />
    <section className="hero"><div className="hero-in"><Masjid />
      <div className="hero-t"><h1>{user ? `Welcome back, ${user.name.split(" ")[0]}` : "Dressed from morning to night"}</h1><p>Choose your cloth and colour, and have it stitched by our tailors</p><Link className="btn" href="/shop">Shop the collection</Link></div></div></section>
    <div className="wrap" style={{ paddingBottom: "4rem" }}>
      {items.length > 0 && <section className="section"><div className="head"><h2 className="big">The collection</h2><Link href="/shop">See all items</Link></div><ProductGrid items={items} liked={liked} /></section>}
      {shelves.length > 1 && <section className="section reveal"><div className="head"><h2 className="big">Shop by category</h2></div><ul className="shelves">{shelves.map((c) => <li key={c.id}><Window art={c.art} imageId={c.imageId} colours={c.colours} name="" /><div className="shelf-t glass"><h3><Link href={`/shop?category=${c.slug}`}>{c.name}</Link></h3><span className="small">{plural(c.n, "item")}</span></div></li>)}</ul></section>}
      {news.length > 0 && <section className="section reveal"><div className="head"><h2>From the blog</h2><Link href="/blog">Read all posts</Link></div><ul className="duo">{news.map((p) => <PostCard key={p.id} p={p} />)}</ul></section>}
      <section className="section reveal"><div className="head"><h2>Men’s wear in Sargodha, Punjab and all over Pakistan</h2></div><div className="duo about">
        <div className="stack"><p>Royale, also known as The Royales, is an online shop for men’s wear and unstitched cloth. Choose cloth for a shalwar kameez by colour and material, for weddings, Eid, the office or every day.</p><p>We deliver to Sargodha, Lahore, Faisalabad, Rawalpindi, Multan and every other city in Punjab, and to the rest of Pakistan.</p><p><Link href="/shop">See all men’s wear and cloth</Link></p></div>
        <dl className="stack"><div><dt>How much is delivery?</dt><dd>{rs(Number(s.shipping))}{Number(s.freeShippingOver) > 0 && `, and free from ${rs(Number(s.freeShippingOver))}`}.</dd></div>
          {sizeList(s.tailors).length > 0 && <div><dt>Can you stitch the cloth?</dt><dd>Yes. Pick a size and a tailor on the page of the cloth, for {rs(Number(s.stitching))} a piece.</dd></div>}
          <div><dt>How can I pay?</dt><dd>With cash on delivery, JazzCash{s.bankAccount && " or bank transfer"}.</dd></div></dl></div></section>
    </div>
  </div>;
}
