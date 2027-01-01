"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, products, reviews } from "@/db";
import { actionUser } from "@/lib/auth";
import { changed } from "@/lib/changed";
import { UserError } from "@/lib/errors";
import { f, parse, safe } from "@/lib/form";
import { allow } from "@/lib/rate";
import { received } from "@/lib/reviews";

/** Removes invisible characters, which could turn the letters of the page around them. */
const plain = (s: string) => s.replace(/[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069]+/gu, " ").replace(/\s+/g, " ").trim();
/** One review for each customer and item. A changed review is checked again before it is shown. */
export const saveReview = safe(async (fd) => {
  const me = await actionUser("customer");
  const v = parse(z.object({ productId: f.id, rating: z.coerce.number("Choose 1 to 5 stars.").int().min(1, "Choose 1 to 5 stars.").max(5, "Choose 1 to 5 stars."), name: z.string().transform(plain).pipe(f.text("Name", 40, 2)), text: z.string().transform(plain).pipe(f.text("Review", 500, 5)) }), fd);
  if (!(await allow("review", me.id, 10, 3600))) throw new UserError("Too many reviews in a short time. Try again in an hour.");
  if (!(await received(me.id, v.productId))) throw new UserError("You can review an item after it has been delivered to you.");
  const values = { ...v, language: /[\u0600-\u06ff]/.test(v.text) ? "ur" : "en", approved: false, createdAt: new Date() };
  await (await getDb()).insert(reviews).values({ ...values, userId: me.id }).onConflictDoUpdate({ target: [reviews.userId, reviews.productId], set: values });
  revalidatePath("/", "layout");
  return { ok: "Thank you. We show your review after we have checked it." };
});
export const approveReview = safe(async (fd) => {
  const me = await actionUser("staff"), v = parse(z.object({ id: f.id, show: z.enum(["0", "1"]), written: z.string() }), fd), db = await getDb();
  const [row] = await db.select({ r: reviews, item: products.name }).from(reviews).innerJoin(products, eq(products.id, reviews.productId)).where(eq(reviews.id, v.id));
  if (!row) throw new UserError("Review not found.");
  if (row.r.createdAt.toISOString() !== v.written) throw new UserError("The customer changed this review. Read it again first.");
  await db.update(reviews).set({ approved: v.show === "1" }).where(eq(reviews.id, v.id));
  await changed(me, `${v.show === "1" ? "Approved" : "Hid"} the review of ${row.item} by ${row.r.name}`);
});
export const deleteReview = safe(async (fd) => {
  const me = await actionUser("staff"), [row] = await (await getDb()).delete(reviews).where(eq(reviews.id, f.id.parse(fd.get("id")))).returning();
  if (!row) throw new UserError("Review not found.");
  await changed(me, `Deleted a review with ${row.rating} stars by ${row.name}`);
});
