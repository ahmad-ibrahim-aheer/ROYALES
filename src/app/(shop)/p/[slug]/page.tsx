import Link from "next/link";
import { notFound } from "next/navigation";
import { ne } from "drizzle-orm";
import { addToCart } from "@/app/actions/shop";
import { ViewTransition } from "react";
import { pictureOf } from "@/components/art";
import { Silk } from "@/components/silk";
import { sizeList } from "@/lib/format";
import { ActionForm, LikeButton, ShareRow, TrackView } from "@/components/client";
import { Price, ProductGrid } from "@/components/ui";
import { products } from "@/db";
import { getProduct, listProducts } from "@/lib/catalog";
import { siteUrl } from "@/lib/changed";
import { token } from "@/lib/crypto";
import { likedIds } from "@/lib/mine";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ s?: string }> };
export async function generateMetadata({ params }: Props) {
  const p = await getProduct((await params).slug);
  return p ? { title: p.name, description: p.description.slice(0, 160), ...(p.imageId ? { openGraph: { images: [`/img/${p.imageId}`] } } : {}) } : {};
}
export default async function ProductPage({ params, searchParams }: Props) {
  const p = await getProduct((await params).slug);
  if (!p) notFound();
  const { s } = await searchParams, sizes = sizeList(p.sizes);
  const [liked, more] = await Promise.all([likedIds(), listProducts({ category: p.categorySlug, limit: 4, where: ne(products.id, p.id) })]);
  return <div>
    <TrackView productId={p.id} share={typeof s === "string" ? s : undefined} />
    <section className="cloth">
      <ViewTransition name={`item-${p.id}`} share="morph" default="none"><div className="cloth-bg"><Silk {...pictureOf(p)} name={p.name} moves={p.cloth} /></div></ViewTransition>
      <div className="cloth-card stack">
        <Link className="small" href={`/shop?category=${p.categorySlug}`}>{p.category}</Link>
        <h1>{p.name}</h1>
        <div className="row"><Price p={p} big />{p.off > 0 && <span className="status wait">{p.off}% off</span>}<span className="small muted">{p.stock === 0 ? "Sold out" : p.stock <= 5 ? `Only ${p.stock} left` : "In stock"}</span></div>
        <p style={{ whiteSpace: "pre-line" }}>{p.description}</p>
        {p.stock > 0 && <ActionForm action={addToCart} className="form" submit="Add to cart">
          <input type="hidden" name="productId" value={p.id} /><input type="hidden" name="next" value={`/p/${p.slug}`} />
          {sizes.length > 0 && <fieldset className="sizes"><legend>Size</legend>{sizes.map((x) => <label key={x}><input type="radio" name="size" value={x} required />{x}</label>)}</fieldset>}
          <label className="field">Quantity<input name="qty" type="number" min={1} max={Math.min(20, p.stock)} defaultValue={1} style={{ width: "6rem" }} /></label>
        </ActionForm>}
        <div><LikeButton id={p.id} liked={liked.has(p.id)} count={p.likes} big /></div>
        <ShareRow productId={p.id} name={p.name} url={`${siteUrl()}/p/${p.slug}`} codes={[token(8), token(8), token(8)]} />
      </div>
    </section>
    {more.length > 0 && <section className="wrap page"><div className="head"><h2>More from {p.category}</h2></div><ProductGrid items={more} liked={liked} /></section>}
  </div>;
}
