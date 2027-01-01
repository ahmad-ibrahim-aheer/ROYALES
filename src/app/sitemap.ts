import type { MetadataRoute } from "next";
import { listCategories, listProducts } from "@/lib/catalog";
import { siteUrl } from "@/lib/changed";
import { collections } from "@/lib/collections";
import { policyLinks } from "@/lib/policy-links";

// New items must show up without a new build.
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const at = (path: string) => siteUrl() + path;
  const [items, cats, filled] = await Promise.all([listProducts({ sort: "new", limit: 40_000 }), listCategories(), Promise.all(collections.map(async (c) => (await listProducts({ where: c.where, limit: 1 })).length > 0))]);
  return [
    ...["/", "/shop", "/sale", "/track", "/sargodha-store", ...collections.filter((_, i) => filled[i]).map((c) => `/${c.slug}`), ...policyLinks.map(([slug]) => `/policies/${slug}`)].map((x) => ({ url: at(x) })),
    ...cats.filter((c) => items.some((p) => p.categoryId === c.id)).map((c) => ({ url: at(`/shop?category=${encodeURIComponent(c.slug)}`) })),
    ...items.map((p) => ({ url: at(`/p/${p.slug}`), images: [p.imageId, ...p.photos].filter(Boolean).map((id) => at(`/img/${id}`)) })),
  ];
}
