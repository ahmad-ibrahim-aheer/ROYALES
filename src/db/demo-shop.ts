import type { DB } from "./index";
import * as t from "./schema";

/** The cloth demo: three categories, three cloths, three tailors and one sale. */
export async function addShop(db: Pick<DB, "insert">) {
  const ago = (d: number) => new Date(Date.now() - d * 864e5), cloth = { sizes: "S,M,L,XL", stitch: true, featured: true };
  const cats = await db.insert(t.categories).values([
    { slug: "festive-cloth", name: "Festive cloth", description: "Silk, satin and jamawar for weddings and Eid", position: 1 },
    { slug: "winter-cloth", name: "Winter cloth", description: "Khaddar, karandi and wool for cold days", position: 2 },
    { slug: "summer-cloth", name: "Summer cloth", description: "Cotton, lawn and linen for warm days", position: 3 }]).returning();
  const items = await db.insert(t.products).values([
    { ...cloth, slug: "festive-shine", name: "Festive Shine", categoryId: cats[0].id, art: "satin", price: 12500, stock: 12, colours: "Gold #c8952e,Maroon #6e1f2a,Bottle green #1f5a45,Midnight #1f2a44", materials: "Raw silk,Satin,Jamawar", createdAt: ago(3), description: "Smooth cloth with a soft shine, for weddings and Eid.\n4.5 metres, enough for one kameez and shalwar." },
    { ...cloth, slug: "winter-warm", name: "Winter Warm", categoryId: cats[1].id, art: "swirl", price: 7900, stock: 15, colours: "Camel #a97c4f,Charcoal #3b3b3d,Olive #5a5b3c", materials: "Khaddar,Karandi,Wool blend", createdAt: ago(2), description: "Thick, soft cloth that keeps its shape in cold weather.\n4.5 metres, enough for one kameez and shalwar." },
    { ...cloth, slug: "everyday-plain", name: "Everyday Plain", categoryId: cats[2].id, art: "drape", price: 5400, stock: 20, colours: "Sky blue #8fb0c9,White #efece4,Navy #23304a,Grey #8d8d8b", materials: "Cotton,Lawn,Linen", createdAt: ago(1), description: "Light, plain cloth for office, Jummah and every day.\n4.5 metres, enough for one kameez and shalwar." }]).returning();
  await db.insert(t.settings).values({ key: "tailors", value: "Master Aslam,Master Rafiq,Master Yousaf" }).onConflictDoNothing();
  await db.insert(t.sales).values({ name: "Opening offer", percent: 15, scope: "product", productId: items[2].id, startsAt: ago(2), endsAt: ago(-60) });
  return items;
}
