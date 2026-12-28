import type { DB } from "./index";
import * as t from "./schema";

/** The clothing demo: three categories, three items, one sale and one blog post. */
export async function addShop(db: Pick<DB, "insert">, authorId: string) {
  const ago = (d: number) => new Date(Date.now() - d * 864e5);
  const cats = await db.insert(t.categories).values([
    { slug: "suits", name: "Suits", description: "Two-piece suits for weddings and work", position: 1 },
    { slug: "eastern-wear", name: "Eastern wear", description: "Kurta and shalwar for Jummah, Eid and every day", position: 2 },
    { slug: "casual-wear", name: "Casual wear", description: "Hoodies and joggers for off days", position: 3 }]).returning();
  const items = await db.insert(t.products).values([
    { slug: "midnight-suit", name: "Midnight Suit", categoryId: cats[0].id, art: "suit", price: 24500, stock: 8, sizes: "S,M,L,XL", featured: true, createdAt: ago(3), description: "A two-button jacket and matching trousers in deep navy, with notch lapels.\nShirt and tie not included." },
    { slug: "ivory-kurta-shalwar", name: "Ivory Kurta Shalwar", categoryId: cats[1].id, art: "kurta", price: 7900, stock: 15, sizes: "S,M,L,XL", featured: true, createdAt: ago(2), description: "A knee-length ivory kurta with a band collar, five small gold buttons and a matching shalwar." },
    { slug: "grey-hoodie-set", name: "Grey Hoodie Set", categoryId: cats[2].id, art: "hoodie", price: 5400, stock: 20, sizes: "S,M,L,XL", featured: true, createdAt: ago(1), description: "A soft grey hoodie with a front pocket, and joggers to match." }]).returning();
  await db.insert(t.sales).values({ name: "Opening offer", percent: 15, scope: "product", productId: items[2].id, startsAt: ago(2), endsAt: ago(-60) });
  await db.insert(t.posts).values({ slug: "how-to-measure-for-a-suit", title: "How to measure yourself for a suit", excerpt: "Four measurements to take at home before you choose a size.", art: "suit", authorId, published: true, publishedAt: ago(1), body: "All you need is a soft measuring tape and someone to help you. Stand straight and keep the tape close, not tight.\n\n## Chest\n\nPut the tape around the widest part of your chest, under your arms.\n\n## Shoulders\n\nMeasure across your back, from the end of one shoulder to the end of the other.\n\n## Sleeve\n\nMeasure from the end of the shoulder to the wrist bone with your arm relaxed.\n\n## Waist\n\nMeasure where you normally wear your trousers.\n\nIf you are between two sizes, choose the bigger one. A tailor can take a suit in, but it is much harder to let it out." });
  return items;
}
