import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, products, shares, views } from "@/db";
import { clientIp, getUser } from "@/lib/auth";
import { allow } from "@/lib/rate";

const body = z.object({ productId: z.number().int().positive(), share: z.string().max(20).optional() });
/** Records a product view, at most once per person and item every 30 minutes. */
export async function POST(req: Request) {
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") return new Response(null, { status: 403 });
  const v = body.safeParse(await req.json().catch(() => null));
  if (!v.success) return new Response(null, { status: 400 });
  const { productId, share } = v.data, user = await getUser(), who = user?.id ?? (await clientIp());
  const db = await getDb();
  if (user && user.role !== "customer") return new Response(null, { status: 204 }); // the team does not count as visitors
  if ((await allow("view", `${who}|${productId}`, 1, 1800)) && (await db.$count(products, eq(products.id, productId))))
    await db.insert(views).values({ productId, userId: user?.id });
  if (share && (await allow("visit", `${who}|${share}`, 1, 86400)))
    await db.update(shares).set({ visits: sql`${shares.visits} + 1` }).where(and(eq(shares.code, share), eq(shares.productId, productId), user ? ne(shares.userId, user.id) : undefined));
  return new Response(null, { status: 204 });
}
