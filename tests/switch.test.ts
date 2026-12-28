import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { categories, getDb, likes, orderItems, orders, posts, products, users } from "@/db";
import { switchShop } from "@/db/switch";

it("switching the demo shop keeps what people added or changed", async () => {
  const db = await getDb(), person = (email: string, role: "staff" | "customer" = "customer") => ({ email, role, name: email, passwordHash: "x" });
  const [staff, demo, real] = await db.insert(users).values([person("s@x.test", "staff"), person("demo1@example.com"), person("real@x.test")]).returning();
  const [home, kitchen] = await db.insert(categories).values([{ slug: "home", name: "Home" }, { slug: "kitchen", name: "Kitchen" }]).returning();
  const [lamp, , kettle] = await db.insert(products).values([
    { slug: "sehan-floor-lamp", name: "Sehan Floor Lamp", price: 100, categoryId: home.id }, { slug: "my-own-lamp", name: "My own lamp", price: 100, categoryId: home.id },
    { slug: "dhaba-tea-kettle", name: "Dhaba Tea Kettle", price: 100, categoryId: kitchen.id }, { slug: "chai-cup-pair", name: "Renamed cups", price: 100, categoryId: home.id }]).returning();
  await db.insert(posts).values([{ slug: "a-better-cup-of-chai", title: "Chai", authorId: staff.id }, { slug: "mine", title: "Mine", authorId: staff.id }]);
  const order = (userId: string, publicId: string) => ({ userId, publicId, paymentMethod: "cod" as const, subtotal: 100, shipping: 0, total: 100, name: "n", phone: "p", city: "c", address: "a" });
  const [, kept] = await db.insert(orders).values([order(demo.id, "RY-DEMO1"), order(real.id, "RY-REAL1")]).returning();
  await db.insert(orderItems).values({ orderId: kept.id, productId: lamp.id, name: lamp.name, unitPrice: 100, qty: 1 }); await db.insert(likes).values({ userId: real.id, productId: kettle.id });

  let saved: Record<string, unknown[]> | undefined; const backup = (d: object) => { saved = d as typeof saved; };
  const list = await switchShop(db, false, backup);
  expect(saved).toBeUndefined(); expect(await db.$count(products)).toBe(4);
  expect(list.remove).toMatchObject({ items: ["Sehan Floor Lamp", "Dhaba Tea Kettle"], categories: ["Kitchen"], demoCustomers: 1, demoOrders: 1 }); expect(list.alsoGoesWithTheItems.fromRealAccounts).toBe(1);

  await switchShop(db, true, backup); expect(saved!.items).toHaveLength(2);
  expect((await db.select().from(products)).map((p) => p.slug).sort()).toEqual(["chai-cup-pair", "grey-hoodie-set", "ivory-kurta-shalwar", "midnight-suit", "my-own-lamp"]);
  expect((await db.select().from(orders)).map((o) => o.publicId)).toEqual(["RY-REAL1"]); expect((await db.select().from(orderItems))[0]).toMatchObject({ name: "Sehan Floor Lamp", productId: null });
  expect(await db.$count(users)).toBe(2); expect(await db.$count(posts, eq(posts.slug, "mine"))).toBe(1);
  expect((await switchShop(db, true, backup)).remove).toMatchObject({ items: [], demoCustomers: 0 }); expect(await db.$count(products)).toBe(5); // a second run does nothing

  await db.insert(users).values(person("demo2@example.com")); const [d2] = await db.select().from(users).where(eq(users.email, "demo2@example.com")); await db.insert(orders).values(order(d2.id, "RY-OTHER"));
  await expect(switchShop(db, true, backup)).rejects.toThrow(); expect(await db.$count(users)).toBe(3); // an unexpected order stops everything
});
