import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";

/* 1. Make a private settings file for this PC, with random passwords. */
if (!existsSync(".env.local") && !process.env.AUTH_SECRET) {
  const pw = () => randomBytes(12).toString("base64url");
  writeFileSync(".env.local", readFileSync(".env.example", "utf8")
    .replace("AUTH_SECRET=", `AUTH_SECRET=${randomBytes(48).toString("base64url")}`)
    .replace(/(SEED_\w+_PASSWORD)=/g, (_, k) => `${k}=${pw()}`));
  console.log("Made .env.local with random passwords.");
}
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const { runMigrations } = await import("./migrate");
await runMigrations();
const { getDb, ...t } = await import("./index");
const { hashPassword, token } = await import("../lib/crypto");
const { addShop } = await import("./demo-shop");
const db = await getDb();
const demo = !process.argv.includes("--empty");
const env = (k: string) => process.env[k] ?? "";

/* 2. Admin and staff accounts. An account that already exists is left as it is. */
async function person(role: "admin" | "staff" | "customer", name: string, prefix: string, extra = {}) {
  const email = env(`${prefix}_EMAIL`).toLowerCase(), password = env(`${prefix}_PASSWORD`);
  if (!email || !password) return console.log(`Skipped the ${role} account: ${prefix}_EMAIL or ${prefix}_PASSWORD is empty.`);
  const [old] = await db.select().from(t.users).where(eq(t.users.email, email));
  return old ?? (await db.insert(t.users).values({ role, name, email, passwordHash: await hashPassword(password), ...extra }).returning())[0];
}
const admin = await person("admin", "Royale Admin", "SEED_ADMIN");
const staff = await person("staff", "Blog Writer", "SEED_STAFF");

/* 3. Demo shop. Skipped with --empty, or when the shop already has categories. */
if (demo && staff && !(await db.$count(t.categories))) {
  const ago = (d: number) => new Date(Date.now() - d * 864e5);
  await person("customer", "Sample Customer", "SEED_CUSTOMER", { phone: "03000000000", city: "Lahore", address: "House 1, Sample Street, Gulberg" });
  const items = await addShop(db, staff.id);

  /* Two made-up customers, so the dashboard has something to show. */
  const people = await db.insert(t.users).values([["Ayesha Khan", "Karachi"], ["Bilal Ahmed", "Lahore"]].map(([name, city], i) => ({ name, city, email: `demo${i + 1}@example.com`, passwordHash: "none", phone: "03000000000", address: "Demo address", createdAt: ago(6 - i) }))).returning();
  const [ayesha, bilal] = people, at = (u: typeof ayesha, i: number, d: number) => ({ userId: u.id, productId: items[i].id, createdAt: ago(d) });
  await db.insert(t.views).values([at(ayesha, 1, 2.2), at(ayesha, 2, 2), at(ayesha, 1, 0.3), at(bilal, 0, 1.6), at(bilal, 2, 0.8), at(bilal, 0, 0.2), { ...at(bilal, 0, 1.1), userId: null }, { ...at(bilal, 1, 0.5), userId: null }]);
  await db.insert(t.likes).values([at(ayesha, 1, 2.1), at(ayesha, 2, 0.9), at(bilal, 0, 0.2)]);
  await db.insert(t.shares).values({ ...at(bilal, 0, 0.2), code: token(8), channel: "WhatsApp", visits: 2 });
  for (const [u, i, choice, stitching, status, d] of [[ayesha, 1, { colour: "Camel", material: "Khaddar", size: "M", tailor: "Master Aslam" }, 2500, "confirmed", 1.9], [bilal, 2, { colour: "Sky blue", material: "Cotton" }, 0, "pending", 0.4]] as const) {
    const p = items[i], unitPrice = i === 2 ? Math.round(p.price * 0.85) : p.price, subtotal = unitPrice + stitching, shipping = subtotal >= 5000 ? 0 : 250;
    const [o] = await db.insert(t.orders).values({ publicId: `RY-DEMO${token(4).replace(/\W/g, "X").toUpperCase()}`, userId: u.id, status, paymentMethod: "cod", subtotal, shipping, total: subtotal + shipping, name: u.name, phone: u.phone, city: u.city, address: u.address, createdAt: ago(d) }).returning();
    await db.insert(t.orderItems).values({ orderId: o.id, productId: p.id, name: p.name, ...choice, unitPrice, stitching, qty: 1 });
  }
  console.log(`Added ${items.length} demo products and ${people.length} demo customers.`);
}
await db.execute(sql`select 1`);
console.log(admin ? "Ready. Logins are in .env.local (SEED_ lines). Start with: npm run dev" : "Ready, but there is no admin account.");
process.exit(0);
