import "server-only";
import { and, eq, lt, isNotNull, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { cartItems, getDb } from "@/db";
import { sha256, token } from "./crypto";

const secure = process.env.NODE_ENV === "production", COOKIE = secure ? "__Host-royale-cart" : "royale-cart", DAYS = 60;
/** A cart belongs to a customer, or to a visitor with a secret cookie until they log in. */
export type Owner = { userId: string } | { guestId: string };
export const ownedBy = (o: Owner) => ("userId" in o ? eq(cartItems.userId, o.userId) : eq(cartItems.guestId, o.guestId));
/** The same item in the same choice is one line of a cart. */
export const oneLine = (o: Owner) => ["userId" in o ? cartItems.userId : cartItems.guestId, cartItems.productId, cartItems.size, cartItems.colour, cartItems.material, cartItems.tailor];

export async function cartOwner(user: { id: string } | null): Promise<Owner | null> {
  if (user) return { userId: user.id };
  const value = (await cookies()).get(COOKIE)?.value;
  return value ? { guestId: sha256(value) } : null;
}
/** Gives a visitor a cart. Only possible in an action, because it sets a cookie. */
export async function newGuest(): Promise<Owner> {
  const value = token();
  (await cookies()).set(COOKIE, value, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: DAYS * 86400 });
  if (Math.random() < 0.02) await (await getDb()).delete(cartItems).where(and(isNotNull(cartItems.guestId), lt(cartItems.createdAt, new Date(Date.now() - DAYS * 864e5))));
  return { guestId: sha256(value) };
}
/** After a login or sign-up: what the visitor put in the cart moves to their account. */
export async function keepCart(userId: string) {
  const jar = await cookies(), guest = await cartOwner(null);
  if (!guest) return;
  await (await getDb()).transaction(async (tx) => {
    const lines = await tx.delete(cartItems).where(ownedBy(guest)).returning();
    for (const { id: _, guestId: __, ...line } of lines)
      await tx.insert(cartItems).values({ ...line, userId }).onConflictDoUpdate({ target: oneLine({ userId }), set: { qty: sql`greatest(${cartItems.qty}, excluded.qty)`, saved: sql`${cartItems.saved} and excluded.saved` } });
  });
  jar.set(COOKIE, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
}
