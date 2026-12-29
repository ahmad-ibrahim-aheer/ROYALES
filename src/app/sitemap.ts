import type { MetadataRoute } from "next";
import { desc, eq } from "drizzle-orm";
import { getDb, posts } from "@/db";
import { listCategories, listProducts } from "@/lib/catalog";
import { siteUrl } from "@/lib/changed";
import { policyLinks } from "@/lib/policies";

// New items and posts must show up without a new build.
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = await getDb(), at = (path: string) => siteUrl() + path;
  const [items, cats, news] = await Promise.all([listProducts({ sort: "new", limit: 40_000 }), listCategories(), db.select({ slug: posts.slug, publishedAt: posts.publishedAt }).from(posts).where(eq(posts.published, true)).orderBy(desc(posts.publishedAt)).limit(5000)]);
  return [
    ...["/", "/shop", "/sale", "/blog", "/track", ...policyLinks.map(([slug]) => `/policies/${slug}`)].map((x) => ({ url: at(x) })),
    ...cats.filter((c) => items.some((p) => p.categoryId === c.id)).map((c) => ({ url: at(`/shop?category=${encodeURIComponent(c.slug)}`) })),
    ...items.map((p) => ({ url: at(`/p/${p.slug}`), images: [p.imageId, ...p.photos].filter(Boolean).map((id) => at(`/img/${id}`)) })),
    ...news.map((p) => ({ url: at(`/blog/${p.slug}`), lastModified: p.publishedAt ?? undefined })),
  ];
}
