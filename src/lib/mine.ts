import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { cache } from "react";
import { cartItems, categories, getDb, likes, products } from "@/db";
import { getUser } from "./auth";
import { ownedBy, type Owner } from "./cart-owner";
import { isVisible, productFields } from "./catalog";
import { choiceProblem, tailoring } from "./choice";
import { getSettings } from "./settings";

export const likedIds = cache(async () => {
  const user = await getUser();
  if (!user) return new Set<number>();
  const rows = await (await getDb()).select({ id: likes.productId }).from(likes).where(eq(likes.userId, user.id));
  return new Set(rows.map((r) => r.id));
});
export async function getCart(owner: Owner) {
  const s = await getSettings();
  const rows = await (await getDb()).select({ ...productFields, line: cartItems.id, size: cartItems.size, colour: cartItems.colour, material: cartItems.material, tailor: cartItems.tailor, qty: cartItems.qty, saved: cartItems.saved, visible: sql<boolean>`${isVisible}` })
    .from(cartItems).innerJoin(products, eq(products.id, cartItems.productId)).innerJoin(categories, eq(categories.id, products.categoryId))
    .where(ownedBy(owner)).orderBy(desc(cartItems.createdAt));
  // All choices of one item share the same stock, so they are counted together.
  const all = rows.map((r) => ({ ...r, wanted: rows.filter((x) => x.id === r.id && !x.saved).reduce((n, x) => n + x.qty, 0), stitching: tailoring(r, s), problem: choiceProblem(r, r, s) }));
  const items = all.filter((r) => !r.saved);
  return { items, saved: all.filter((r) => r.saved), subtotal: items.reduce((n, i) => n + (i.final + i.stitching) * i.qty, 0), ready: items.length > 0 && items.every((i) => i.visible && !i.problem && (i.preorder || i.stock >= i.wanted)) };
}
export const cartCount = async (owner: Owner) =>
  (await getDb()).$count(cartItems, and(ownedBy(owner), eq(cartItems.saved, false)));
