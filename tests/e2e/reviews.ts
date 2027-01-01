/* Puts the sample reviews into the test shop, and only there. */
if (process.env.PGLITE_DIR !== ".data/e2e" || process.env.DATABASE_URL) throw Error("Only for the test shop");
const { getDb, products, reviews } = await import("../../src/db"), { samples } = await import("../../src/lib/sample-reviews");
const db = await getDb(), items = await db.select({ id: products.id }).from(products).orderBy(products.id);
await db.insert(reviews).values(samples.map((s, i) => ({ ...s, productId: items[i % items.length].id, approved: true })));
process.exit(0);
export {};
