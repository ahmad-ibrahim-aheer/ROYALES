import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, ne } from "drizzle-orm";
import { auditLog, getDb, sessions, users } from "@/db";
import { keepCart } from "./cart-owner";
import { sha256, token } from "./crypto";
import { UserError } from "./errors";

const secure = process.env.NODE_ENV === "production";
const COOKIE = secure ? "__Host-royale" : "royale";
export type User = Omit<typeof users.$inferSelect, "passwordHash">;
export type Role = User["role"];

export const clientIp = async () => (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";

export async function startSession(user: { id: string; role: Role }) {
  const db = await getDb();
  const value = token();
  const hours = user.role === "customer" ? 24 * 30 : 12; // panel logins end the same day
  const expiresAt = new Date(Date.now() + hours * 3600_000);
  await endSession();
  await db.insert(sessions).values({ id: sha256(value), userId: user.id, expiresAt, device: ((await headers()).get("user-agent") ?? "").slice(0, 200) });
  (await cookies()).set(COOKIE, value, { httpOnly: true, secure, sameSite: "lax", path: "/", expires: expiresAt });
  await keepCart(user.id);
}
export async function endSession() {
  const jar = await cookies();
  const value = jar.get(COOKIE)?.value;
  if (!value) return;
  await (await getDb()).delete(sessions).where(eq(sessions.id, sha256(value)));
  jar.set(COOKIE, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
}
export async function endOtherSessions(userId: string) {
  const value = (await cookies()).get(COOKIE)?.value ?? "";
  await (await getDb()).delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.id, sha256(value))));
}

export const getUser = cache(async (): Promise<User | null> => {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  const db = await getDb();
  const [row] = await db.select({ user: users }).from(sessions).innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.id, sha256(value)), gt(sessions.expiresAt, new Date()), eq(users.disabled, false)));
  if (!row) return null;
  const { passwordHash: _, ...user } = row.user;
  return user;
});

/** For pages: sends people without access to the right login page. */
export async function pageUser(role: Role = "customer", next = "/account"): Promise<User> {
  const user = await getUser();
  if (user && canUse(user.role, role)) return user;
  redirect(role === "customer" ? `/login?next=${encodeURIComponent(next)}` : "/staff/login");
}
/** For actions: every change checks the role again on the server. */
export async function actionUser(role: Role = "customer"): Promise<User> {
  const user = await getUser();
  if (!user) throw new UserError("Please log in first.");
  if (!canUse(user.role, role)) throw new UserError("You do not have access to do this.");
  return user;
}
const level: Record<Role, number> = { customer: 0, staff: 1, admin: 2 };
export const canUse = (have: Role, need: Role) => level[have] >= level[need];
export const homeFor = (role: Role) => (role === "admin" ? "/admin" : role === "staff" ? "/staff/orders" : "/account");

export async function audit(actor: User, action: string) {
  await (await getDb()).insert(auditLog).values({ actorId: actor.id, action });
}
/** Only allow going back to a page on this site. */
export const safeNext = (v: unknown, fallback: string) =>
  typeof v === "string" && /^\/(?![/\\])[\w\-/?=&.%]*$/.test(v) ? v : fallback;
