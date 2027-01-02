import Link from "next/link";
import { Window } from "@/components/art";
import { Facts } from "@/components/facts";
import { Masjid } from "@/components/masjid";
import { ProductGrid } from "@/components/ui";
import { ReviewWall } from "@/components/wall";
import { getUser } from "@/lib/auth";
import { listProducts, listShelves } from "@/lib/catalog";
import { siteUrl } from "@/lib/changed";
import { stitchPrice, tailorsOf } from "@/lib/choice";
import { collections } from "@/lib/collections";
import { shopData } from "@/lib/seo";
import { TrackForm } from "@/components/track";
import { shopNotes } from "@/lib/notes";
import { wallReviews } from "@/lib/reviews";
import { plural, rs } from "@/lib/format";
import { likedIds } from "@/lib/mine";
import { payText } from "@/lib/pay";
import { getSettings } from "@/lib/settings";

export const metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [s, user, items, shelves, liked, reviews] = await Promise.all([getSettings(), getUser(), listProducts({ limit: 9 }), listShelves(), likedIds(), wallReviews()]);
  const shop = shopData(s), tailors = tailorsOf(s);
  return <div>
    <Facts data={{ "@context": "https://schema.org", "@graph": [shop, { "@type": "WebSite", name: "Royale", alternateName: shop.alternateName, url: `${siteUrl()}/`, publisher: { "@id": shop["@id"] } }] }} />
    <section className="hero"><div className="hero-in"><Masjid />
      <div className="hero-t"><h1>{user ? `Welcome back, ${user.name.split(" ")[0]}` : "Unstitched suits for men"}</h1><p>Choose your shalwar qameez cloth and colour, and {tailors.length ? "have it stitched by our tailors" : "we bring it to your door"}</p><Link className="btn" href="/unstitched-suits">Shop unstitched suits</Link></div></div></section>
    <div className="wrap" style={{ paddingBottom: "4rem" }}>
      {items.length > 0 && <section className="section"><div className="head"><h2 className="big">The collection</h2><Link href="/shop">See all items</Link></div><ProductGrid items={items} liked={liked} /></section>}
      {shelves.length > 1 && <section className="section reveal"><div className="head"><h2 className="big">Shop by category</h2></div><ul className="shelves">{shelves.map((c) => <li key={c.id}><Window art={c.art} imageId={c.imageId} colours={c.colours} name="" /><div className="shelf-t glass"><h3><Link href={`/shop?category=${c.slug}`}>{c.name}</Link></h3><span className="small">{plural(c.n, "item")}</span></div></li>)}</ul></section>}
      <section className="section reveal" id="track"><div className="duo about"><div className="stack"><h2 className="big">Track your order</h2><p>Enter your order number to see where your order is. You do not need to log in.</p><p className="muted">You get the number when you order. The same number is on your parcel, so you can check that it is yours.</p></div><TrackForm /></div></section>
      <section className="section reveal"><div className="head"><h2>Unstitched clothes in Sargodha and all over Pakistan</h2></div><div className="duo about">
        <div className="stack"><p>Royale, also called The Royale, is a shop in Sargodha for men’s unstitched suits. Choose cloth for a shalwar qameez (shalwar kameez) by colour and material, for weddings, Eid, the office or every day.</p><p>We deliver in <Link href="/sargodha-store">Sargodha</Link> {s.localDeliveryTime}, and to Lahore, Faisalabad, Rawalpindi, Multan and the rest of Pakistan {s.deliveryTime}.</p><ul className="row">{collections.map((c) => <li key={c.slug}><Link className="btn line sm" href={`/${c.slug}`}>{c.label}</Link></li>)}</ul></div>
        <dl className="stack"><div><dt>How much is delivery?</dt><dd>{rs(Number(s.shipping))}{Number(s.freeShippingOver) > 0 && `, and free from ${rs(Number(s.freeShippingOver))}`}.</dd></div>
          {tailors.length > 0 && <div><dt>Can you stitch the cloth?</dt><dd>Yes. Pick a size and a tailor on the page of the cloth. The price is {stitchPrice(tailors)} a piece.</dd></div>}
          <div><dt>How can I pay?</dt><dd>With {payText(s)}.</dd></div></dl></div></section>
    </div>
    <section className="say"><div className="wrap"><div className="head"><h2 className="big">{reviews.length ? "What our customers say" : "Why shop with Royale"}</h2></div></div><ReviewWall reviews={reviews.length < 5 ? [...reviews, ...shopNotes(s)] : reviews} /></section>
  </div>;
}
