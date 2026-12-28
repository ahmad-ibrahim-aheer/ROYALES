import Link from "next/link";
import { notFound } from "next/navigation";
import { ne } from "drizzle-orm";
import { addToCart } from "@/app/actions/shop";
import { ViewTransition } from "react";
import { Facts } from "@/components/facts";
import { silkOf, slidesOf, Window } from "@/components/art";
import { Gallery } from "@/components/gallery";
import { Choices, DyeRoom } from "@/components/choices";
import { colourList, sizeList } from "@/lib/format";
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
  const [shop, liked, more] = await Promise.all([getSettings(), likedIds(), listProducts({ category: p.categorySlug, limit: 4, where: ne(products.id, p.id) })]);
  const tailors = p.stitch ? sizeList(shop.tailors) : [];
  return <div>
    <Facts data={productData(p)} />
    <TrackView productId={p.id} share={typeof s === "string" ? s : undefined} />
    <DyeRoom><section className="wrap item">
      <ViewTransition name={`item-${p.id}`} share="morph" default="none"><div className="item-pics">{slides.length ? <Gallery slides={slides} silk={silk === undefined ? undefined : silk && `/img/${silk}`} tone={colourList(p.colours)[0]?.hex ?? "#c8952e"} name={p.name} /> : <Window name={p.name} />}</div></ViewTransition>
      <div className="details stack">
        <Link className="small" href={`/shop?category=${p.categorySlug}`}>{p.category}</Link>
        <h1>{p.name}</h1>
        <div className="row"><Price p={p} big />{p.off > 0 && <span className="status wait">{p.off}% off</span>}<span className="small muted">{p.stock === 0 ? "Sold out" : p.stock <= 5 ? `Only ${p.stock} left` : "In stock"}</span></div>
        <p style={{ whiteSpace: "pre-line" }}>{p.description}</p>
        {p.stock > 0 && <ActionForm action={addToCart} className="form" submit="Add to cart" extra="Buy now">
          <input type="hidden" name="productId" value={p.id} /><input type="hidden" name="next" value={`/p/${p.slug}`} />
          <Choices colours={colourList(p.colours)} materials={sizeList(p.materials)} sizes={p.stitch && !tailors.length ? [] : sizes} tailors={tailors.length ? tailors : undefined} stitching={Number(shop.stitching)} price={p.final} max={Math.min(20, p.stock)} />
        </ActionForm>}
        <div><LikeButton id={p.id} liked={liked.has(p.id)} count={p.likes} big /></div>
        <ShareRow productId={p.id} name={p.name} url={`${siteUrl()}/p/${p.slug}`} codes={[token(8), token(8), token(8)]} />
      </div>
    </section></DyeRoom>
    {more.length > 0 && <section className="wrap page"><div className="head"><h2>More from {p.category}</h2></div><ProductGrid items={more} liked={liked} /></section>}
  </div>;
}
