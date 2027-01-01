import { eq, ilike, or, type SQL } from "drizzle-orm";
import { products } from "@/db";

export type Collection = { slug: string; label: string; h1: string; title: string; about: string; where: SQL };
const madeOf = (...cloths: string[]) => or(...cloths.flatMap((c) => [ilike(products.materials, `%${c}%`), ilike(products.name, `%${c}%`)]))!;
/** Pages with the words people search for. Each fills itself from the materials and names of the items, and Google only gets the ones that have items. */
export const collections: Collection[] = [
  { slug: "unstitched-suits", label: "Men's unstitched suits", h1: "Unstitched suits for men", title: "Unstitched suits and clothes for men in Pakistan", about: "Unstitched clothes for a shalwar qameez, by colour and material. Take the cloth as it is, or have it stitched in your size", where: eq(products.stitch, true) },
  { slug: "wash-and-wear", label: "Men's wash and wear suits", h1: "Wash and wear suits for men", title: "Men's wash and wear suits in Pakistan", about: "Wash and wear cloth for a men's shalwar qameez, easy to wash and quick to iron", where: madeOf("wash and wear", "wash & wear", "wash n wear", "wash'n'wear") },
  { slug: "cotton-suits", label: "Men's cotton suits", h1: "Cotton suits for men", title: "Men's cotton suits, unstitched, in Pakistan", about: "Unstitched cotton for a men's shalwar qameez, light for warm days", where: madeOf("cotton") },
  { slug: "winter-collection", label: "Men's winter shalwar qameez", h1: "Winter shalwar qameez cloth for men", title: "Men's winter collection, khaddar and karandi", about: "Unstitched khaddar, karandi and wool for a warm men's shalwar qameez", where: madeOf("khaddar", "karandi", "wool") },
];
