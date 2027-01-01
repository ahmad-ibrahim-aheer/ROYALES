import "server-only";
import { and, avg, count, desc, eq } from "drizzle-orm";
import { categories, getDb, orderItems, orders, products, reviews } from "@/db";
import { isVisible } from "./catalog";

export type Review = { id: number; name: string; rating: number; text: string; language: string; product: string; slug: string; /** Where a note of the shop leads, instead of an item. */ href?: string };
/** Reviews for the wall on the home page, the newest first and with every rating. Made-up ones are only used while building the site. */
export async function wallReviews(): Promise<Review[]> {
  // shortcut: the newest 60, more would make the page heavy
  const db = await getDb(), rows = await db.select({ id: reviews.id, name: reviews.name, rating: reviews.rating, text: reviews.text, language: reviews.language, product: products.name, slug: products.slug }).from(reviews)
    .innerJoin(products, eq(products.id, reviews.productId)).innerJoin(categories, eq(categories.id, products.categoryId)).where(and(eq(reviews.approved, true), isVisible)).orderBy(desc(reviews.id)).limit(60);
  if (process.env.NODE_ENV === "production" || rows.length >= 5) return rows;
  const items = await db.select({ product: products.name, slug: products.slug }).from(products).limit(6);
  return items.length ? [...rows, ...(await import("./sample-reviews")).samples.map((s, i) => ({ id: -1 - i, ...s, ...items[i % items.length] }))] : rows;
}
/** The reviews of one item, with the average of all of them. */
export async function itemReviews(productId: number) {
  const db = await getDb(), mine = and(eq(reviews.productId, productId), eq(reviews.approved, true));
  const [rows, [sum]] = await Promise.all([db.select().from(reviews).where(mine).orderBy(desc(reviews.id)).limit(50), db.select({ n: count(), average: avg(reviews.rating).mapWith(Number) }).from(reviews).where(mine)]);
  return { rows, n: sum.n, average: Math.round((sum.average ?? 0) * 10) / 10 };
}
/** True when an order with this item has reached this customer. */
export async function received(userId: string, productId: number) {
  const [row] = await (await getDb()).select({ id: orders.id }).from(orders).innerJoin(orderItems, eq(orderItems.orderId, orders.id)).where(and(eq(orders.userId, userId), eq(orders.status, "delivered"), eq(orderItems.productId, productId))).limit(1);
  return !!row;
}
export const myReview = async (userId: string, productId: number) => (await (await getDb()).select().from(reviews).where(and(eq(reviews.userId, userId), eq(reviews.productId, productId))))[0];
/** Reviews that wait for somebody to check them. */
export const reviewsToDo = async () => (await getDb()).$count(reviews, eq(reviews.approved, false));
