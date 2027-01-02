import { inArray, sql } from "drizzle-orm";
import { getDb, settings, type DB } from "@/db";

export const defaults = {
  announcement: "Free delivery on orders over Rs 5,000",
  shipping: "250",
  freeShippingOver: "5000",
  /** Stitching: "1" is on, empty is off. Then the normal price for one piece and the tailors, see savedTailors in choice.ts. */
  tailoring: "1",
  stitching: "2500",
  tailors: "",
  instagram: "the_royales.4",
  whatsapp: "03086772082",
  contactPhone: "",
  contactEmail: "",
  /** Ways to pay: "1" is on, empty is off. */
  payCod: "1",
  payJazzcash: "1",
  payBank: "1",
  payOnline: "1",
  jazzcashNumber: "",
  jazzcashTitle: "",
  bankName: "",
  bankTitle: "",
  bankAccount: "",
  /** Used in the policies and in emails. */
  businessName: "Royale",
  businessAddress: "",
  deliveryTime: "in 2 to 4 days",
  localDeliveryTime: "the same day or the next day",
  returnDays: "7",
  /** Google Analytics and Meta Pixel. Empty means off. */
  gaId: "",
  pixelId: "",
};
export type Settings = typeof defaults;

export async function getSettings(): Promise<Settings> {
  const db = await getDb();
  const rows = await db.select().from(settings).where(inArray(settings.key, Object.keys(defaults)));
  return { ...defaults, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) };
}
export async function saveSettings(values: Partial<Settings>) {
  const db = await getDb();
  for (const [key, value] of Object.entries(values))
    await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}
/** Every change in the panels moves this number, and open pages refresh when they see it move. */
export async function bumpVersion(db?: DB) {
  db ??= await getDb();
  await db.insert(settings).values({ key: "version", value: "1" })
    .onConflictDoUpdate({ target: settings.key, set: { value: sql`(${settings.value}::bigint + 1)::text` } });
}
export async function getVersion() {
  const db = await getDb();
  const [row] = await db.select().from(settings).where(inArray(settings.key, ["version"]));
  return row?.value ?? "0";
}
export const shippingFor = (subtotal: number, s: Settings) =>
  subtotal === 0 || (Number(s.freeShippingOver) > 0 && subtotal >= Number(s.freeShippingOver)) ? 0 : Number(s.shipping);
