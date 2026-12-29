import { and, asc, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { cache } from "react";
import { categories, getDb, products } from "@/db";
import { colourList } from "./format";

/** The best sale running right now for a product, in percent. Every price on the site comes from here. */
export const percentOff = sql<number>`coalesce((select max(s.percent) from sales s
  where s.active and s.starts_at <= now() and s.ends_at > now()
    and (s.scope = 'all' or (s.scope = 'category' and s.category_id = "products"."category_id")
      or (s.scope = 'product' and s.product_id = "products"."id"))), 0)`.mapWith(Number);
export const finalPrice = sql<number>`greatest(1, round("products"."price" * (100 - ${percentOff}) / 100.0))::int`.mapWith(Number);
export const likeCount = sql<number>`(select count(*) from likes l where l.product_id = "products"."id")`.mapWith(Number);

export const productFields = {
  id: products.id, slug: products.slug, name: products.name, description: products.description,
  price: products.price, stock: products.stock, preorder: products.preorder, sizes: products.sizes, colours: products.colours, materials: products.materials, stitch: products.stitch, categoryId: products.categoryId, imageId: products.imageId, photos: products.photos, silkId: products.silkId, art: products.art, cloth: categories.cloth,
  featured: products.featured, hidden: products.hidden, createdAt: products.createdAt,
  category: categories.name, categorySlug: categories.slug, categoryHidden: categories.hidden,
  off: percentOff, final: finalPrice, likes: likeCount,
};
export const isVisible = and(eq(products.hidden, false), eq(categories.hidden, false))!;

const escaped = (s: string) => s.replace(/[\\%_]/g, "\\$&");
/** Every colour in the shop, once. */
export const shopColours = cache(async () => {
  const rows = await (await getDb()).selectDistinct({ c: products.colours }).from(products).innerJoin(categories, eq(categories.id, products.categoryId)).where(isVisible);
  return [...new Map(rows.flatMap((r) => colourList(r.c)).map((c) => [`${c.name} ${c.hex}`, c])).values()];
});

export type Sort = "popular" | "new" | "low" | "high";
export async function listProducts(o: { category?: string; q?: string; colours?: string[]; nearTo?: number; sale?: boolean; featured?: boolean; sort?: Sort; limit?: number; offset?: number; where?: SQL } = {}) {
  const db = await getDb();
  const where: SQL[] = [isVisible];
  if (o.category) where.push(eq(categories.slug, o.category));
  if (o.sale) where.push(sql`${percentOff} > 0`);
  if (o.featured) where.push(eq(products.featured, true));
  if (o.where) where.push(o.where);
  if (o.colours) where.push(or(...o.colours.map((c) => ilike(sql`',' || ${products.colours}`, `%,${escaped(c)} #%`))) ?? sql`false`);
  if (o.q) {
    const like = `%${escaped(o.q)}%`;
    where.push(or(ilike(products.name, like), ilike(products.description, like), ilike(products.colours, like), ilike(categories.name, like))!);
  }
  const order = { popular: desc(likeCount), new: desc(products.createdAt), low: asc(finalPrice), high: desc(finalPrice) }[o.sort ?? "popular"];
  return db.select(productFields).from(products).innerJoin(categories, eq(categories.id, products.categoryId))
    .where(and(...where)).orderBy(...(o.nearTo ? [desc(eq(products.categoryId, o.nearTo))] : []), order, asc(products.id)).limit(o.limit ?? 24).offset(o.offset ?? 0);
}
export type Product = Awaited<ReturnType<typeof listProducts>>[number];

export async function getProduct(slug: string) {
  const db = await getDb();
  const [row] = await db.select(productFields).from(products).innerJoin(categories, eq(categories.id, products.categoryId))
    .where(and(eq(products.slug, slug), isVisible));
  return row as Product | undefined;
}
export async function listCategories() {
  const db = await getDb();
  return db.select().from(categories).where(eq(categories.hidden, false)).orderBy(asc(categories.position), asc(categories.name));
}
/** Categories for the home page, each with the picture of one of its items. */
export async function listShelves() {
  const db = await getDb();
  const [cats, covers] = await Promise.all([listCategories(), db.selectDistinctOn([products.categoryId], { id: products.categoryId, art: products.art, imageId: products.imageId, colours: products.colours, n: sql<number>`(select count(*) from products x where x.category_id = "products"."category_id" and not x.hidden)`.mapWith(Number) })
    .from(products).where(eq(products.hidden, false)).orderBy(products.categoryId, sql`${products.imageId} is null and ${products.art} is null`, desc(products.featured), desc(products.createdAt))]);
  return cats.flatMap((c) => { const cover = covers.find((x) => x.id === c.id); return cover ? [{ ...c, art: cover.art, imageId: cover.imageId, colours: cover.colours, n: cover.n }] : []; });
}
