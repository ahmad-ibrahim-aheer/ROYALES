import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { connect, createServer, type AddressInfo } from "node:net";
import { beforeEach, describe, expect, it } from "vitest";
import { cartItems, categories, getDb, images, orderItems, orders, products, users, type DB } from "@/db";
import { copyShop } from "@/db/copy";
import * as schema from "@/db/schema";
import { listProducts } from "@/lib/catalog";
import { moveOrder, placeOrder } from "@/lib/checkout";
import { groupOf, groups, inFront, matching } from "@/lib/colours";
import { claim, handlerOf } from "@/lib/handler";
import { letter, whatsappText } from "@/lib/letters";
import { policy } from "@/lib/policies";
import { policyLinks } from "@/lib/policy-links";
import { defaults } from "@/lib/settings";
import { deliver, type Mail } from "@/lib/smtp";

let db: DB, userId: string, item: number, cat: number;
const delivery = { name: "Sana <b>", phone: "03001234567", city: "Lahore", address: "House 1, Street 2", note: "", email: "sana@example.com" };
beforeEach(async () => {
  db = await getDb(); for (const t of [orders, users, products, categories, images]) await db.delete(t);
  [{ id: userId }] = await db.insert(users).values({ name: "T", email: "t@example.com", passwordHash: "none", city: "Lahore" }).returning();
  [{ id: cat }] = await db.insert(categories).values({ slug: "c", name: "C" }).returning();
  [{ id: item }] = await db.insert(products).values({ slug: "a", name: "Navy cloth", price: 1000, stock: 1, preorder: true, colours: "Deep navy #22304f,Sky #7fb2dd", categoryId: cat }).returning();
});
const stock = async () => (await db.select().from(products).where(eq(products.id, item)))[0].stock;
const order = async (qty: number) => { await db.insert(cartItems).values({ userId, productId: item, qty, colour: "Sky" }); return placeOrder(db, { userId, method: "cod", delivery, expectedTotal: qty * 1000, settings: { ...defaults, shipping: "0" } }); };

describe("pre-orders", () => {
  it("leaves the stock alone when there is not enough, also after cancelling", async () => {
    const o = await order(3); expect(await stock()).toBe(1); expect((await db.select().from(orderItems))[0].preorder).toBe(true);
    await moveOrder(db, o.id, "cancelled"); expect(await stock()).toBe(1);
  });
  it("takes from the stock when there is enough", async () => { const o = await order(1); expect(await stock()).toBe(0); await moveOrder(db, o.id, "cancelled"); expect(await stock()).toBe(1); });
  it("is refused for items without pre-orders", async () => { await db.update(products).set({ preorder: false }); await expect(order(3)).rejects.toThrow(); expect(await db.$count(orders)).toBe(0); });
});

describe("colours", () => {
  it("puts dyes into the group a person would", () => { for (const [name, hex] of Object.entries(groups)) expect(groupOf(hex)).toBe(name); expect([groupOf("#22304f"), groupOf("#6e1f2a"), groupOf("#c8952e")]).toEqual(["Blue", "Red", "Yellow"]); });
  it("finds by name and by group, and shows that colour first", async () => {
    const sold = [{ name: "Deep navy", hex: "#22304f" }, { name: "Sky", hex: "#7fb2dd" }, { name: "Maroon", hex: "#6e1f2a" }], names = (w: string) => matching(w, sold).map((c) => c.name);
    expect(names("blue")).toEqual(["Deep navy", "Sky"]); expect(names("NAVY")).toEqual(["Deep navy"]); expect(names("zzz")).toEqual([]);
    expect(await listProducts({ colours: ["Sky"] })).toHaveLength(1); expect(await listProducts({ colours: ["Sk%"] })).toHaveLength(0); expect(await listProducts({ colours: [] })).toHaveLength(0);
    expect(inFront("Deep navy #22304f,Sky #7fb2dd", ["Sky"])).toBe("Sky #7fb2dd,Deep navy #22304f");
  });
});

describe("messages to the customer", () => {
  it("says what was ordered and what comes next, and escapes names", async () => {
    const o = await order(1), items = await db.select().from(orderItems), s = { ...defaults, whatsapp: "03001112222" }, first = letter(o, items, s, "https://shop.test")!;
    expect(first.text).toContain("Navy cloth"); expect(first.text).toContain("Our salesman will contact you"); expect(first.html).not.toContain("<b>"); expect(first.html).toContain("Navy cloth");
    expect(letter({ ...o, status: "confirmed" }, items, s, "")!.subject).toContain("is confirmed"); expect(letter({ ...o, status: "shipped", courier: "TCS", trackingNumber: "77" }, items, s, "")!.text).toContain("TCS. The tracking number is 77");
    expect(letter({ ...o, status: "delivered" }, items, s, "")).toBeNull(); expect(whatsappText(o, s)).toContain(o.publicId);
  });
  const mail: Mail = { to: "sana@example.com", from: "Royale\r\nBcc: x@evil.test", subject: "Hi\r\nBcc: y@evil.test", text: ".\r\n.\r\nسلام", html: "<p>.</p>" };
  /** A small mail server that answers like Gmail and keeps what it was told. */
  const server = async (accept: boolean) => {
    const got: string[] = []; const s = createServer((c) => { let data = false; c.write("220 hi\r\n"); c.on("error", () => {}); c.on("data", (b) => { for (const l of b.toString().split("\r\n").slice(0, -1)) { got.push(l); if (data) { if (l === ".") { data = false; c.write("250 ok\r\n"); } } else if (l === "DATA") { data = true; c.write("354 go\r\n"); } else if (l.startsWith("EHLO")) c.write("250-hello\r\n250 AUTH PLAIN\r\n"); else if (l.startsWith("AUTH")) c.write(accept ? "235 ok\r\n" : "535 wrong password\r\n"); else if (l === "QUIT") c.end(); else c.write("250 ok\r\n"); } }); });
    await new Promise<void>((ok) => s.listen(0, "127.0.0.1", ok)); return { got, s, socket: () => connect((s.address() as AddressInfo).port, "127.0.0.1") };
  };
  it("hands an email to a mail server, and no text can add a receiver", async () => {
    const { got, s, socket } = await server(true); await deliver(socket(), mail, "shop@gmail.test", "secret");
    expect(got).toContain("RCPT TO:<sana@example.com>"); expect(got.filter((l) => l.startsWith("RCPT"))).toHaveLength(1); expect(got.some((l) => /^bcc/i.test(l))).toBe(false); expect(got.filter((l) => l === ".")).toHaveLength(1);
    expect(got.join("\n")).toContain(Buffer.from(mail.text).toString("base64")); await expect(deliver(socket(), { ...mail, to: "a@b.c>\r\nRCPT TO:<z@z.z" }, "shop@gmail.test", "x")).rejects.toThrow("not an email"); s.close();
  });
  it("reports a refused login", async () => { const { s, socket } = await server(false); await expect(deliver(socket(), mail, "shop@gmail.test", "bad")).rejects.toThrow("535"); s.close(); });
});

it("the first person handles a customer, until a colleague takes over", async () => {
  const [a, b] = await db.insert(users).values(["A", "B"].map((name) => ({ name, role: "staff" as const, email: `${name}@x.test`, passwordHash: "none", city: "Lahore" }))).returning();
  expect(await handlerOf(db, userId)).toBeUndefined(); expect((await Promise.all([claim(db, userId, a.id), claim(db, userId, b.id)])).filter(Boolean)).toHaveLength(1);
  await claim(db, userId, a.id, true); expect(await claim(db, userId, b.id)).toBe(false); expect((await handlerOf(db, userId)).name).toBe("A");
  await claim(db, userId, b.id, true); expect((await handlerOf(db, userId)).name).toBe("B");
});

it("fills every policy from the settings", () => {
  for (const [slug] of policyLinks) expect(policy(slug, { ...defaults, businessName: "My Shop" })!.body).toContain("My Shop");
  expect(policy("returns", { ...defaults, returnDays: "0" })!.body).not.toContain("within"); expect(policy("constructor", defaults)).toBeUndefined();
});

it("copies the whole shop into an empty database, and never into a full one", async () => {
  const [{ id: imageId }] = await db.insert(images).values({ data: Buffer.from([0, 1, 255]) }).returning(); await db.update(products).set({ imageId }); await order(1);
  const to = drizzle(new PGlite(), { schema }) as DB; await migrate(to, { migrationsFolder: "drizzle" }); await copyShop(db, to);
  expect(await to.select().from(orders)).toEqual(await db.select().from(orders)); expect([...(await to.select().from(images))[0].data]).toEqual([0, 1, 255]);
  const [fresh] = await to.insert(categories).values({ slug: "new", name: "New" }).returning(); expect(fresh.id).toBeGreaterThan(cat);
  await expect(copyShop(db, to)).rejects.toThrow("not empty");
});
