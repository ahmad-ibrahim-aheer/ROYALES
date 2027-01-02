import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { cartItems, categories, getDb, orderItems, orders, payments, products, sales, users, type DB } from "@/db";
import { getProduct, listProducts } from "@/lib/catalog";
import { choiceProblem, stitchPrice, tailoring, tailorsOf } from "@/lib/choice";
import { policy } from "@/lib/policies";
import { moveOrder, placeOrder } from "@/lib/checkout";
import { checkTotp, decrypt, encrypt, hashPassword, totpCode, verifyPassword } from "@/lib/crypto";
import { finishPayment, sign, signatureOk, startPayment } from "@/lib/jazzcash";
import { allow } from "@/lib/rate";
import { defaults } from "@/lib/settings";
import { getAnalytics } from "@/lib/analytics";

let db: DB, userId: string, a: number, b: number, cat: number;
const day = 864e5, delivery = { name: "T", phone: "03001234567", city: "Lahore", address: "House 1, Street 2", note: "" };
const settings = { ...defaults, shipping: "250", freeShippingOver: "5000" };
const order = (expectedTotal: number, method: "cod" | "jazzcash_gateway" = "cod") => placeOrder(db, { userId, method, delivery, expectedTotal, settings });
const stock = async (id: number) => (await db.select().from(products).where(eq(products.id, id)))[0].stock;

beforeEach(async () => {
  db = await getDb();
  for (const t of [sales, orders, users, products, categories]) await db.delete(t);
  [{ id: userId }] = await db.insert(users).values({ name: "T", email: "t@example.com", passwordHash: "none", city: "Lahore" }).returning();
  [{ id: cat }] = await db.insert(categories).values({ slug: "c", name: "C" }).returning();
  [{ id: a }, { id: b }] = await db.insert(products).values([{ slug: "a", name: "A", price: 1000, stock: 5, categoryId: cat }, { slug: "b", name: "B", price: 999, stock: 1, categoryId: cat }]).returning();
});
const put = (productId: number, qty: number, saved = false) => db.insert(cartItems).values({ userId, productId, qty, saved });
const sale = (x: Partial<typeof sales.$inferInsert>) => db.insert(sales).values({ name: "S", percent: 10, scope: "all", startsAt: new Date(Date.now() - day), endsAt: new Date(Date.now() + day), ...x });

describe("prices and sales", () => {
  it("uses the biggest running sale and ignores ended, future and switched-off ones", async () => {
    await sale({ percent: 10 }); await sale({ percent: 25, scope: "product", productId: b });
    await sale({ percent: 90, active: false }); await sale({ percent: 80, endsAt: new Date(Date.now() - 1000) }); await sale({ percent: 70, startsAt: new Date(Date.now() + 1e6) });
    expect(await getProduct("a")).toMatchObject({ off: 10, final: 900 });
    expect(await getProduct("b")).toMatchObject({ off: 25, final: 749 });
    expect(await listProducts({ sale: true })).toHaveLength(2);
  });
  it("hides products of a hidden category", async () => {
    await db.update(categories).set({ hidden: true });
    expect(await getProduct("a")).toBeUndefined();
    expect(await listProducts()).toHaveLength(0);
  });
  it("treats search signs as plain text", async () => { expect(await listProducts({ q: "%" })).toHaveLength(0); });
});

describe("checkout", () => {
  it("charges sale prices and delivery, lowers stock and keeps saved items", async () => {
    await sale({ percent: 10, scope: "category", categoryId: cat }); await put(a, 2); await put(b, 1, true);
    expect(await order(2050)).toMatchObject({ subtotal: 1800, shipping: 250, total: 2050 });
    expect(await stock(a)).toBe(3);
    expect(await db.select().from(cartItems)).toHaveLength(1);
  });
  it("gives free delivery from the set amount", async () => { await put(a, 5); expect((await order(5000)).shipping).toBe(0); });
  it("refuses a changed price and leaves cart and stock alone", async () => {
    await put(a, 1); await expect(order(1)).rejects.toThrow("price changed");
    expect(await stock(a)).toBe(5); expect(await db.select().from(cartItems)).toHaveLength(1);
  });
  it("never oversells and rolls back the whole order", async () => {
    await put(a, 1); await put(b, 2); await expect(order(3248)).rejects.toThrow("not enough stock");
    expect(await stock(a)).toBe(5); expect(await db.select().from(orders)).toHaveLength(0);
  });
  it("makes one order when sent twice at once", async () => {
    await put(a, 1);
    const r = await Promise.allSettled([order(1250), order(1250)]);
    expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1); expect(await stock(a)).toBe(4);
  });
  it("puts stock back once when cancelled, and blocks steps backwards", async () => {
    await put(a, 2); const o = await order(2250);
    await moveOrder(db, o.id, "cancelled"); expect(await stock(a)).toBe(5);
    await expect(moveOrder(db, o.id, "cancelled")).rejects.toThrow(); await expect(moveOrder(db, o.id, "confirmed")).rejects.toThrow();
    expect(await stock(a)).toBe(5);
  });
});

describe("cloth and stitching", () => {
  const cloth = { colour: "Navy", material: "Cotton" }, tailored = { ...settings, stitching: "2500", tailors: "Aslam,Rafiq" };
  const buy = (expectedTotal: number, s = tailored) => placeOrder(db, { userId, method: "cod", delivery, expectedTotal, settings: s });
  const pick = (x: object) => db.insert(cartItems).values({ userId, productId: a, qty: 1, ...cloth, ...x });
  beforeEach(async () => { await db.update(products).set({ colours: "Navy #22304f,Gold #c8952e", materials: "Cotton,Lawn", sizes: "S,M", stitch: true }).where(eq(products.id, a)); });
  it("charges the fixed price for every stitched piece, and sales only lower the cloth", async () => {
    await sale({ percent: 10 }); await pick({ size: "M", tailor: "Aslam", qty: 2 }); await pick({});
    expect(await buy(7700)).toMatchObject({ subtotal: 7700, shipping: 0 }); // 3 × 900 + 2 × 2500
    expect(await db.select().from(orderItems).orderBy(orderItems.id)).toMatchObject([{ ...cloth, size: "M", tailor: "Aslam", unitPrice: 900, stitching: 2500, qty: 2 }, { ...cloth, size: "", tailor: "", unitPrice: 900, stitching: 0, qty: 1 }]);
    expect(await stock(a)).toBe(2);
  });
  it("refuses a choice that is not offered", async () => {
    const item = { colours: "Navy #22304f", materials: "Cotton", sizes: "S,M", stitch: true }, ok = { ...cloth, size: "", tailor: "" };
    expect(choiceProblem(item, ok, tailored)).toBeUndefined(); expect(choiceProblem(item, { ...ok, size: "M", tailor: "Aslam" }, tailored)).toBeUndefined();
    for (const [x, what] of [[{ colour: "Pink" }, "colour"], [{ material: "" }, "material"], [{ tailor: "Me", size: "M" }, "tailor"], [{ tailor: "Aslam" }, "size"], [{ size: "M" }, "size"]] as const) expect(choiceProblem(item, { ...ok, ...x }, tailored)).toContain(what);
    expect(choiceProblem({ ...item, stitch: false }, { ...ok, size: "M", tailor: "Aslam" }, tailored)).toContain("tailor");
  });
  it("uses a tailor's own price, and sells only cloth when stitching is off", async () => {
    const own = { ...tailored, tailors: JSON.stringify([{ name: "Aslam", price: 4000, about: "Ready in 5 days" }, { name: "Rafiq", price: null, about: "" }]) }, off = { ...own, tailoring: "" }, item = { colours: "", materials: "", sizes: "M", stitch: true }, pickOf = (tailor: string) => ({ colour: "", material: "", size: tailor && "M", tailor });
    expect([tailoring({ tailor: "Aslam" }, own), tailoring({ tailor: "Rafiq" }, own), tailoring({ tailor: "" }, own)]).toEqual([4000, 2500, 0]); expect(stitchPrice(tailorsOf(own))).toBe("from Rs 2,500"); expect(stitchPrice(tailorsOf(tailored))).toBe("Rs 2,500");
    expect(tailorsOf(off)).toEqual([]); expect(choiceProblem(item, pickOf("Aslam"), own)).toBeUndefined(); expect(choiceProblem(item, pickOf("Aslam"), off)).toContain("do not stitch"); expect(choiceProblem(item, pickOf(""), off)).toBeUndefined();
    for (const slug of ["shipping", "returns", "privacy", "terms"]) expect(JSON.stringify(policy(slug, off))).not.toMatch(/stitch|tailor/i); expect(JSON.stringify(policy("returns", own))).toContain("Stitched clothes");
    await pick({ size: "M", tailor: "Aslam" }); await expect(buy(5250, off)).rejects.toThrow("the way you chose it"); await buy(5000, own); expect((await db.select().from(orderItems)).at(-1)).toMatchObject({ tailor: "Aslam", stitching: 4000 });
  });
  it("stops the order when the tailoring price or the tailor changed", async () => {
    await pick({ size: "M", tailor: "Aslam" });
    await expect(buy(3750, { ...tailored, stitching: "3000" })).rejects.toThrow("price changed"); await expect(buy(3750, { ...tailored, tailors: "Rafiq" })).rejects.toThrow("the way you chose it");
    expect(await stock(a)).toBe(5); expect((await buy(3750)).total).toBe(3750);
  });
});

describe("JazzCash gateway", () => {
  const start = async () => { await put(a, 1); const o = await order(1250, "jazzcash_gateway"); const p = (await startPayment(db, o, "http://localhost/x"))!; return { o, p }; };
  const answer = (f: Record<string, string>, change: Record<string, string> = {}): Record<string, string> => { const x: Record<string, string> = { pp_MerchantID: "MC-TEST", pp_TxnRefNo: f.pp_TxnRefNo, pp_Amount: f.pp_Amount, pp_ResponseCode: "000", ...change }; return { ...x, pp_SecureHash: sign(x, "test-salt") }; };
  const paid = async () => (await db.select().from(orders))[0].paymentStatus;
  it("signs the request in paisa", async () => { const { p } = await start(); expect(p.fields.pp_Amount).toBe("125000"); expect(signatureOk(p.fields, "test-salt")).toBe(true); });
  it("marks paid for a good answer, also when it arrives twice", async () => { const { p } = await start(), x = answer(p.fields); expect((await finishPayment(db, x)).result).toBe("paid"); expect((await finishPayment(db, x)).result).toBe("paid"); expect(await paid()).toBe("paid"); });
  it("rejects a changed answer, a wrong amount, a wrong merchant and an unknown payment", async () => {
    const { p } = await start();
    for (const x of [{ ...answer(p.fields, { pp_ResponseCode: "999" }), pp_ResponseCode: "000" }, answer(p.fields, { pp_Amount: "100" }), answer(p.fields, { pp_MerchantID: "OTHER" }), answer(p.fields, { pp_TxnRefNo: "T0" }), {}])
      expect((await finishPayment(db, x as Record<string, string>)).result).toBe("invalid");
    expect(await paid()).toBe("unpaid");
  });
  it("records a refused payment without marking the order paid", async () => { const { p } = await start(); expect((await finishPayment(db, answer(p.fields, { pp_ResponseCode: "101" }))).result).toBe("failed"); expect(await paid()).toBe("unpaid"); expect((await db.select().from(payments))[0].responseCode).toBe("101"); });
});

describe("security tools", () => {
  it("checks passwords", async () => { const h = await hashPassword("correct horse"); expect(h).not.toContain("correct"); expect(await verifyPassword("correct horse", h)).toBe(true); expect(await verifyPassword("wrong", h)).toBe(false); expect(await verifyPassword("x", undefined)).toBe(false); });
  it("matches the RFC 6238 example and uses each code once", () => {
    const s = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; expect(totpCode(s, 1)).toBe("287082");
    expect(checkTotp(s, "287082", 0, 59_000)).toBe(1); expect(checkTotp(s, "287082", 1, 59_000)).toBeNull(); expect(checkTotp(s, "éééééé", 0, 59_000)).toBeNull();
  });
  it("encrypts and notices tampering", () => { const e = encrypt("hello"); expect(decrypt(e)).toBe("hello"); const raw = Buffer.from(e, "base64"); raw[raw.length - 1] ^= 1; expect(() => decrypt(raw.toString("base64"))).toThrow(); });
  it("limits repeated tries", async () => { const r = []; for (let i = 0; i < 4; i++) r.push(await allow("t", "x", 3, 60)); expect(r).toEqual([true, true, true, false]); });
});
it("builds analytics with and without an area", async () => { await put(a, 1); await order(1250); for (const c of [undefined, "Lahore"]) { const r = await getAnalytics(30, c); expect(r.totals.orders).toBe(1); expect(r.daily).toHaveLength(30); expect(r.daily.at(-1)!.value).toBe(1250); expect(r.items.find((i) => i.id === a)!.sold).toBe(1); } expect((await getAnalytics(30, "Quetta")).totals.orders).toBe(0); });

