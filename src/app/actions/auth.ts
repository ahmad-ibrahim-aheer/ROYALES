"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, gt, lt } from "drizzle-orm";
import { z } from "zod";
import { getDb, passwordResets, sessions, users } from "@/db";
import { actionUser, audit, clientIp, endOtherSessions, endSession, homeFor, safeNext, startSession } from "@/lib/auth";
import { checkTotp, decrypt, encrypt, hashPassword, sha256, verifyPassword } from "@/lib/crypto";
import { UserError } from "@/lib/errors";
import { f, parse, safe } from "@/lib/form";
import { allow } from "@/lib/rate";

const loginSchema = z.object({ email: f.email, password: z.string().min(1, "Password is missing.").max(200), code: z.string().trim().max(10).default(""), next: z.string().default("") });

/** Both login pages take every account, and each one goes to its own place. */
export const logIn = safe(async (fd) => {
  const v = parse(loginSchema, fd);
  const ip = await clientIp();
  if (!(await allow("login-ip", ip, 30, 900)) || !(await allow("login", `${ip}|${v.email}`, 8, 900)) || !(await allow("login-email", v.email, 40, 900)))
    throw new UserError("Too many tries. Wait 15 minutes and try again.");
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.email, v.email));
  const ok = await verifyPassword(v.password, user?.passwordHash);
  // The message never says which part was wrong.
  if (!ok || !user || user.disabled) throw new UserError("The email or password is not right.");
  if (user.totpSecret) {
    if (!v.code) return { needCode: true };
    const step = checkTotp(decrypt(user.totpSecret), v.code.replace(/\s/g, ""), user.totpLastStep);
    if (!step) return { needCode: true, error: "This code is not right. Enter the newest code from your app." };
    const [first] = await db.update(users).set({ totpLastStep: step }).where(and(eq(users.id, user.id), lt(users.totpLastStep, step))).returning({ id: users.id });
    if (!first) return { needCode: true, error: "This code was already used. Wait for the next one." };
  }
  await startSession(user);
  redirect(user.role === "customer" ? safeNext(v.next, "/account") : homeFor(user.role));
});

export const signUp = safe(async (fd) => {
  const v = parse(z.object({ name: f.text("Name", 80), email: f.email, phone: f.phone, city: f.city, password: f.password, next: z.string().default("") }), fd);
  if (!(await allow("signup", await clientIp(), 10, 3600))) throw new UserError("Too many new accounts from this connection. Try again in an hour.");
  const { next, password, ...rest } = v;
  const db = await getDb();
  const [user] = await db.insert(users).values({ ...rest, passwordHash: await hashPassword(password) }).onConflictDoNothing().returning();
  if (!user) throw new UserError("This email already has an account. Log in instead.");
  await startSession(user);
  redirect(safeNext(next, "/account"));
});

export async function logOut() {
  await endSession();
  redirect("/");
}

export const saveProfile = safe(async (fd) => {
  const user = await actionUser();
  const v = parse(z.object({ name: f.text("Name", 80), phone: f.phone, city: f.city, address: f.optional("Address", 300) }), fd);
  await (await getDb()).update(users).set(v).where(eq(users.id, user.id));
  revalidatePath("/", "layout");
  return { ok: "Profile saved." };
});

async function confirmPassword(userId: string, password: string) {
  if (!(await allow("confirm", userId, 10, 900))) throw new UserError("Too many tries. Wait 15 minutes and try again.");
  const [row] = await (await getDb()).select({ hash: users.passwordHash }).from(users).where(eq(users.id, userId));
  if (!(await verifyPassword(password, row?.hash))) throw new UserError("Your current password is not right.");
}
export const changePassword = safe(async (fd) => {
  const user = await actionUser();
  const v = parse(z.object({ current: z.string().max(200), password: f.password }), fd);
  await confirmPassword(user.id, v.current);
  const db = await getDb();
  await db.update(users).set({ passwordHash: await hashPassword(v.password) }).where(eq(users.id, user.id));
  await db.delete(passwordResets).where(eq(passwordResets.userId, user.id)); // an old reset link must not undo this
  await endOtherSessions(user.id);
  return { ok: "Password changed. Other devices were logged out." };
});
export const logOutOthers = safe(async () => {
  await endOtherSessions((await actionUser()).id);
  return { ok: "All other devices were logged out." };
});

export const turnOnTwoStep = safe(async (fd) => {
  const user = await actionUser("staff");
  const v = parse(z.object({ current: z.string().max(200), secret: z.string().regex(/^[A-Z2-7]{32}$/), code: z.string().trim().length(6, "The code has 6 digits.") }), fd);
  await confirmPassword(user.id, v.current);
  const step = checkTotp(v.secret, v.code, 0);
  if (!step) throw new UserError("This code is not right. Enter the newest code from your app.");
  await (await getDb()).update(users).set({ totpSecret: encrypt(v.secret), totpLastStep: step }).where(eq(users.id, user.id));
  await endOtherSessions(user.id);
  await audit(user, "Turned on two-step login");
  revalidatePath("/", "layout");
  return { ok: "Two-step login is on." };
});
export const turnOffTwoStep = safe(async (fd) => {
  const user = await actionUser("staff");
  await confirmPassword(user.id, String(fd.get("current") ?? ""));
  await (await getDb()).update(users).set({ totpSecret: null, totpLastStep: 0 }).where(eq(users.id, user.id));
  await audit(user, "Turned off two-step login");
  revalidatePath("/", "layout");
  return { ok: "Two-step login is off." };
});

export const resetPassword = safe(async (fd) => {
  const v = parse(z.object({ token: z.string().max(100), password: f.password }), fd);
  if (!(await allow("reset", await clientIp(), 10, 900))) throw new UserError("Too many tries. Wait 15 minutes and try again.");
  const passwordHash = await hashPassword(v.password);
  const role = await (await getDb()).transaction(async (tx) => {
    const [row] = await tx.delete(passwordResets).where(and(eq(passwordResets.id, sha256(v.token)), gt(passwordResets.expiresAt, new Date()))).returning();
    if (!row) throw new UserError("This link was already used or is too old. Ask the shop for a new one.");
    const [user] = await tx.update(users).set({ passwordHash }).where(eq(users.id, row.userId)).returning({ role: users.role });
    await tx.delete(sessions).where(eq(sessions.userId, row.userId));
    return user.role;
  });
  redirect(role === "customer" ? "/login?reset=1" : "/staff/login?reset=1");
});
