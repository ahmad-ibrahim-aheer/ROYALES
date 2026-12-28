import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { cache } from "react";
import { cartItems, categories, getDb, likes, products } from "@/db";
import { getUser } from "./auth";
import { isVisible, productFields } from "./catalog";
import { sizeList } from "./format";

export const likedIds = cache(async () => {
  const user = await getUser();
  if (!user) return new Set<number>();
  const rows = await (await getDb()).select({ id: likes.productId }).from(likes).where(eq(likes.userId, user.id));
  return new Set(rows.map((r) => r.id));
});
export async function getCart(userId: string) {
  const rows = await (await getDb()).select({ ...productFields, size: cartItems.size, qty: cartItems.qty, saved: cartItems.saved, visible: sql<boolean>`${isVisible}` })
    .from(cartItems).innerJoin(products, eq(products.id, cartItems.productId)).innerJoin(categories, eq(categories.id, products.categoryId))
    .where(eq(cartItems.userId, userId)).orderBy(desc(cartItems.createdAt));
  // Two sizes of one item share the same stock, so they are counted together.
  const all = rows.map((r) => ({ ...r, wanted: rows.filter((x) => x.id === r.id && !x.saved).reduce((n, x) => n + x.qty, 0), sizeOk: r.sizes ? sizeList(r.sizes).includes(r.size) : !r.size }));
  const items = all.filter((r) => !r.saved);
  return { items, saved: all.filter((r) => r.saved), subtotal: items.reduce((n, i) => n + i.final * i.qty, 0), ready: items.length > 0 && items.every((i) => i.visible && i.sizeOk && i.stock >= i.wanted) };
}
export const cartCount = async (userId: string) =>
  (await getDb()).$count(cartItems, and(eq(cartItems.userId, userId), eq(cartItems.saved, false)));
