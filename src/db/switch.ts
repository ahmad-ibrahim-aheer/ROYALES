/* Changes a shop that still has the first demo (lamps, kettles, sneakers) to the cloth demo.
   Only shows the list, unless --apply is given. Keeps everything a person added or changed. */
import { mkdirSync, writeFileSync } from "node:fs";
import { and, eq, inArray, isNull, like, notInArray, sql } from "drizzle-orm";
import { getDb, type DB } from "./index";
import * as t from "./schema";
import { addShop } from "./demo-shop";

const oldItems: Record<string, string> = {
  "sehan-floor-lamp": "Sehan Floor Lamp", "courtyard-chair": "Courtyard Chair", "balcony-planter": "Balcony Planter", "gul-cushion": "Gul Cushion", "dhaba-tea-kettle": "Dhaba Tea Kettle", "chai-cup-pair": "Chai Cup Pair", "three-tier-tiffin": "Three Tier Tiffin",
  "crown-canvas-tote": "Crown Canvas Tote", "mall-road-sneakers": "Mall Road Sneakers", "clifton-sunglasses": "Clifton Sunglasses", "shahi-wrist-watch": "Shahi Wrist Watch", "studio-headphones": "Studio Headphones", "mehfil-speaker": "Mehfil Speaker", "weekend-radio": "Weekend Radio",
};
const oldCats = ["home", "kitchen", "fashion", "tech"], oldPosts = ["a-better-cup-of-chai", "light-a-room-with-one-lamp", "winter-collection-notes"], newCats = ["festive-cloth", "winter-cloth", "summer-cloth"];

export async function switchShop(db: DB, apply: boolean, backup: (data: object, tx: Pick<DB, "execute">) => unknown) {
  return db.transaction(async (tx) => {
    // An item whose name or picture was changed belongs to the owner now, so it stays
    const items = (await tx.select().from(t.products).where(and(inArray(t.products.slug, Object.keys(oldItems)), isNull(t.products.imageId)))).filter((p) => p.name === oldItems[p.slug]);
    const ids = items.map((p) => p.id), stay = await tx.select({ name: t.products.name, categoryId: t.products.categoryId }).from(t.products).where(notInArray(t.products.id, ids));
    const cats = (await tx.select().from(t.categories).where(inArray(t.categories.slug, oldCats))).filter((c) => !stay.some((p) => p.categoryId === c.id)), catIds = cats.map((c) => c.id);
    const sales = (await tx.select().from(t.sales)).filter((s) => (s.productId && ids.includes(s.productId)) || (s.categoryId && catIds.includes(s.categoryId)));
    const posts = await tx.select().from(t.posts).where(and(inArray(t.posts.slug, oldPosts), isNull(t.posts.imageId)));
    const people = await tx.select().from(t.users).where(and(sql`${t.users.email} ~ '^demo[0-9]+@example[.]com$'`, eq(t.users.role, "customer"))), who = people.map((u) => u.id);
    const orders = await tx.select().from(t.orders).where(and(inArray(t.orders.userId, who), like(t.orders.publicId, "RY-DEMO%"))), orderIds = orders.map((o) => o.id);
    const lines = await tx.select().from(t.orderItems).where(inArray(t.orderItems.orderId, orderIds));
    const likes = await tx.select().from(t.likes).where(inArray(t.likes.productId, ids)), carts = await tx.select().from(t.cartItems).where(inArray(t.cartItems.productId, ids));
    const views = await tx.select().from(t.views).where(inArray(t.views.productId, ids)), shares = await tx.select().from(t.shares).where(inArray(t.shares.productId, ids));
    const have = await tx.select({ slug: t.categories.slug }).from(t.categories).where(inArray(t.categories.slug, newCats)), [author] = await tx.select({ id: t.users.id }).from(t.users).where(eq(t.users.role, "staff")).orderBy(t.users.createdAt).limit(1);
    const real = (rows: { userId: string | null }[]) => rows.filter((r) => r.userId && !who.includes(r.userId)).length;
    const report = {
      remove: { items: items.map((p) => p.name), categories: cats.map((c) => c.name), sales: sales.map((s) => s.name), posts: posts.map((p) => p.title), demoCustomers: people.length, demoOrders: orders.length },
      alsoGoesWithTheItems: { likes: likes.length, views: views.length, shares: shares.length, inCarts: carts.length, fromRealAccounts: real(likes) + real(views) + real(shares) + real(carts) },
      keep: { items: stay.map((p) => p.name), otherAccounts: (await tx.$count(t.users)) - people.length, otherOrders: (await tx.$count(t.orders)) - orders.length },
      add: have.length ? "nothing, the cloth categories are already there" : "3 categories, 3 items, 1 sale, 1 blog post, 3 tailors",
    };
    if (!apply) return report;
    if (!have.length && !author) throw new Error("There is no blog staff account to write the new post.");
    await backup({ items, cats, sales, posts, people, orders, lines, likes, carts, views, shares }, tx);
    await tx.delete(t.orders).where(inArray(t.orders.id, orderIds));
    await tx.delete(t.users).where(inArray(t.users.id, who)); // stops everything if a demo customer has another order
    await tx.delete(t.products).where(inArray(t.products.id, ids));
    await tx.delete(t.categories).where(inArray(t.categories.id, catIds));
    await tx.delete(t.posts).where(inArray(t.posts.id, posts.map((p) => p.id)));
    if (!have.length) await addShop(tx, author.id);
    return report;
  });
}

if (process.argv[1]?.endsWith("switch.ts")) {
  const apply = process.argv.includes("--apply");
  console.log(process.env.DATABASE_URL ? "Online database" : "Database on this PC");
  console.log(JSON.stringify(await switchShop(await getDb(), apply, async (data, tx) => {
    // Online there is no folder that stays, so the backup goes into the database, in the same step as the change
    if (process.env.DATABASE_URL) { await tx.execute(sql`create table if not exists removed_demo (at timestamptz default now(), data jsonb)`); await tx.execute(sql`insert into removed_demo (data) values (${JSON.stringify(data)}::jsonb)`); return console.log("Backup: table removed_demo"); }
    mkdirSync(".data", { recursive: true }); const file = `.data/removed-${Date.now()}.json`; writeFileSync(file, JSON.stringify(data)); console.log(`Backup: ${file}`);
  }), null, 2));
  console.log(apply ? "Done." : "Nothing was changed. Add --apply to do it.");
  process.exit(0);
}
