import type { Metadata } from "next";
import type { Product } from "./catalog";
import { siteUrl } from "./changed";
import { rs, sizeList } from "./format";
import { payText } from "./pay";
import { tailorsOf } from "./choice";
import type { Settings } from "./settings";

/** What an item is, in the words people search for. */
export const kind = (p: { stitch: boolean }) => (p.stitch ? "unstitched suit for men" : "men's wear");

/** Joins facts into one description. Google shows about 160 letters, so what does not fit is left out. */
export function brief(...parts: (string | false | undefined)[]) {
  let text = "";
  for (const part of parts) { const x = part && part.replace(/\s+/g, " ").trim(); if (x && text.length + x.length < 165) text += (text && " ") + (/[.!?]$/.test(x) ? x : `${x}.`); }
  return text;
}
/** Ends at a full stop or comma where it can, otherwise after a whole word. */
const cut = (s: string, n: number) => {
  const x = s.replace(/\s+/g, " ").trim(), short = x.slice(0, n);
  return x.length <= n ? x : (/^.{30,}(?=[.,!?;] )/.exec(short)?.[0] ?? short.slice(0, short.lastIndexOf(" ")));
};

export function productMeta(p: Product): Metadata {
  return {
    title: `${p.name}, ${kind(p)}`,
    description: brief(cut(p.description, 90) || `${p.name}, ${kind(p)}`, sizeList(p.materials).join(", "), `${rs(p.final)}, delivery all over Pakistan`),
    alternates: { canonical: `/p/${p.slug}` },
    ...(p.imageId ? { openGraph: { images: [`/img/${p.imageId}`] } } : {}),
  };
}
/** Facts about an item for Google. The drawn cloth is not a photo of the item, so it is not sent as one. */
export function productData(p: Product, reviews: { n: number; average: number }) {
  const url = `${siteUrl()}/p/${p.slug}`, photos = [p.imageId, ...p.photos].filter(Boolean).map((id) => `${siteUrl()}/img/${id}`);
  return [{
    "@context": "https://schema.org", "@type": "Product", name: p.name, url, sku: String(p.id), category: p.category, description: p.description || `${p.name}, ${kind(p)}`,
    ...(photos.length && { image: photos }), ...(p.materials && { material: sizeList(p.materials).join(", ") }),
    brand: { "@type": "Brand", name: "Royale" }, audience: { "@type": "PeopleAudience", suggestedGender: "male" },
    ...(reviews.n && { aggregateRating: { "@type": "AggregateRating", ratingValue: reviews.average, reviewCount: reviews.n } }),
    offers: { "@type": "Offer", url, price: p.final, priceCurrency: "PKR", itemCondition: "https://schema.org/NewCondition", availability: `https://schema.org/${p.stock > 0 ? "InStock" : p.preorder ? "PreOrder" : "OutOfStock"}` },
  }, trail(["Shop", "/shop"], [p.category, `/shop?category=${p.categorySlug}`], [p.name, `/p/${p.slug}`])];
}
/** The shop itself for Google, the same on every page that names it. */
export const shopData = (s: Settings) => ({
  "@type": ["ClothingStore", "OnlineStore"], "@id": `${siteUrl()}/#shop`, name: "Royale", alternateName: ["The Royale", "The Royales", "Royales"], url: `${siteUrl()}/`, logo: `${siteUrl()}/brand/icon-512.png`, image: `${siteUrl()}/brand/icon-512.png`,
  description: `Unstitched suits and shalwar qameez cloth for men${tailorsOf(s).length ? ", with tailoring" : ""}. ${s.payCod && "Cash on delivery. "}Delivery in Sargodha ${s.localDeliveryTime}, and in the rest of Pakistan ${s.deliveryTime}.`,
  address: { "@type": "PostalAddress", ...(s.businessAddress && { streetAddress: s.businessAddress }), addressLocality: "Sargodha", addressRegion: "Punjab", addressCountry: "PK" },
  areaServed: [{ "@type": "City", name: "Sargodha" }, { "@type": "State", name: "Punjab" }, { "@type": "Country", name: "Pakistan" }], currenciesAccepted: "PKR", paymentAccepted: payText(s),
  ...(s.instagram && { sameAs: [`https://www.instagram.com/${s.instagram}`] }), ...(s.whatsapp && { telephone: `+92${s.whatsapp.slice(1)}` }),
});
export const trail = (...steps: [string, string][]) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: steps.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: siteUrl() + path })) });
