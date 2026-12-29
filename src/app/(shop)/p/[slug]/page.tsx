import Link from "next/link";
import { notFound } from "next/navigation";
import { ne } from "drizzle-orm";
import { addToCart } from "@/app/actions/shop";
import { ViewTransition } from "react";
import { Facts } from "@/components/facts";
import { silkOf, slidesOf, Window } from "@/components/art";
import { Gallery } from "@/components/gallery";
import { Choices, DyeRoom } from "@/components/choices";
import { Count } from "@/components/counting";
import { colourList, rs, sizeList, stockState, whatsapp } from "@/lib/format";
import { Icon } from "@/components/icons";
import { ActionForm, LikeButton, ShareRow, TrackView } from "@/components/client";
import { Price, ProductGrid } from "@/components/ui";
import { products } from "@/db";
import { getProduct, listProducts } from "@/lib/catalog";
import { siteUrl } from "@/lib/changed";
import { token } from "@/lib/crypto";
import { getSettings } from "@/lib/settings";
import { likedIds } from "@/lib/mine";
import { productData, productMeta } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ s?: string }> };
export async function generateMetadata({ params }: Props) {
  const p = await getProduct((await params).slug);
  return p ? productMeta(p) : {};
}
export default async function ProductPage({ params, searchParams }: Props) {
  const p = await getProduct((await params).slug);
  if (!p) notFound();
  const { s } = await searchParams, sizes = sizeList(p.sizes), slides = slidesOf(p), silk = silkOf(p);
  const [shop, liked, more] = await Promise.all([getSettings(), likedIds(), listProducts({ nearTo: p.categoryId, limit: 4, where: ne(products.id, p.id) })]);
  const tailors = p.stitch ? sizeList(shop.tailors) : [];
  const url = `${siteUrl()}/p/${p.slug}`, state = stockState(p), free = Number(shop.freeShippingOver);
  return <div>
    <Count hit={{ event: "view_item", value: p.final, items: [{ id: p.id, name: p.name, qty: 1 }] }} />
    <Facts data={productData(p)} />
    <TrackView productId={p.id} share={typeof s === "string" ? s : undefined} />
    <DyeRoom><section className="wrap item">
      <ViewTransition name={`item-${p.id}`} share="morph" default="none"><div className="item-pics">{slides.length ? <Gallery slides={slides} silk={silk === undefined ? undefined : silk && `/img/${silk}`} tone={colourList(p.colours)[0]?.hex ?? "#c8952e"} name={p.name} /> : <Window name={p.name} />}</div></ViewTransition>
      <div className="details stack">
        <Link className="small" href={`/shop?category=${p.categorySlug}`}>{p.category}</Link>
        <h1>{p.name}</h1>
        <div className="row"><Price p={p} big />{p.off > 0 && <span className="status wait">{p.off}% off</span>}<span className={`status ${{ "In stock": "good", "Pre-order": "wait", "Sold out": "bad" }[state]}`}>{state}</span>{p.stock > 0 && p.stock <= 5 && <span className="small muted">Only {p.stock} left</span>}</div>
        <p style={{ whiteSpace: "pre-line" }}>{p.description}</p>
        {state === "Pre-order" && <p className="msg">This item is not in stock yet. Order it now, and we tell you the expected date before we confirm.</p>}
        {state !== "Sold out" && <ActionForm action={addToCart} className="form" submit="Add to cart" extra="Buy now">
          <input type="hidden" name="productId" value={p.id} /><input type="hidden" name="next" value={`/p/${p.slug}`} />
          <Choices colours={colourList(p.colours)} materials={sizeList(p.materials)} sizes={p.stitch && !tailors.length ? [] : sizes} tailors={tailors.length ? tailors : undefined} stitching={Number(shop.stitching)} price={p.final} max={p.preorder ? 20 : Math.min(20, p.stock)} />
        </ActionForm>}
        <div className="row">{shop.whatsapp && <a className="btn line" href={whatsapp(shop.whatsapp, `Hello, I want to order ${p.name} for ${rs(p.final)}. ${url}`)} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size={20} />Order on WhatsApp</a>}</div>
        <ul className="terms small"><li><strong>Cash on delivery</strong> all over Pakistan</li><li><strong>Pay in advance</strong> with JazzCash{shop.bankAccount && " or bank transfer"}</li><li><strong>Delivery</strong> {rs(Number(shop.shipping))}{free > 0 && `, free from ${rs(free)}`}, {shop.deliveryTime}</li><li><Link href="/policies/returns">Returns and exchange</Link></li></ul>
        <p className="small muted">The real colour can look a little different from the pictures, because of the light and your screen.</p>
        <div><LikeButton id={p.id} liked={liked.has(p.id)} count={p.likes} big /></div>
        <ShareRow productId={p.id} name={p.name} url={url} codes={[token(8), token(8), token(8)]} />
      </div>
    </section></DyeRoom>
    {more.length > 0 && <section className="wrap page"><div className="head"><h2>Related products</h2></div><ProductGrid items={more} liked={liked} /></section>}
  </div>;
}
