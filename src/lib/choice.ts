import { colourList, rs, sizeList } from "./format";
import type { Settings } from "./settings";

type Offer = { colours: string; materials: string; sizes: string; stitch: boolean };
export type Tailor = { name: string; price: number | null; about: string };
type Choice = { colour: string; material: string; size: string; tailor: string };

/** Every tailor the admin saved. Older shops have only names with commas. */
export const savedTailors = (v: string): Tailor[] => (v.startsWith("[") ? JSON.parse(v) : sizeList(v).map((name) => ({ name, price: null, about: "" })));
type Shop = Pick<Settings, "tailoring" | "tailors" | "stitching">;
/** The tailors customers can choose, each with a price. Empty when stitching is turned off. */
export const tailorsOf = (s: Shop) => (s.tailoring ? savedTailors(s.tailors).map((t) => ({ ...t, price: t.price ?? Number(s.stitching) })) : []);
/** The tailors for one item. Cloth without sizes cannot be stitched. */
export const tailorsFor = (item: Pick<Offer, "stitch" | "sizes">, s: Shop) => (item.stitch && item.sizes ? tailorsOf(s) : []);
/** "Rs 2,500", or "from Rs 2,000" when the tailors have different prices. */
export const stitchPrice = (t: { price: number }[]) => { const all = t.map((x) => x.price), low = Math.min(...all); return `${all.some((x) => x !== low) ? "from " : ""}${rs(low)}`; };

/** What is wrong with how an item was chosen, or nothing. The cart, the checkout and the item page all ask here. */
export function choiceProblem(item: Offer, c: Choice, s: Shop) {
  const wrong = (offered: string[], chosen: string) => (offered.length ? !offered.includes(chosen) : !!chosen);
  if (wrong(colourList(item.colours).map((x) => x.name), c.colour)) return "Choose a colour.";
  if (wrong(sizeList(item.materials), c.material)) return "Choose a material.";
  if (c.tailor && !tailorsOf(s).length) return "We do not stitch clothes at the moment. Choose the cloth unstitched.";
  if (c.tailor && !tailorsFor(item, s).some((t) => t.name === c.tailor)) return "Choose a tailor.";
  if (wrong(item.stitch && !c.tailor ? [] : sizeList(item.sizes), c.size)) return "Choose a size.";
}
/** The price of the chosen tailor to stitch one piece, or 0 for unstitched cloth. */
export const tailoring = (c: Pick<Choice, "tailor">, s: Shop) => (c.tailor ? tailorsOf(s).find((t) => t.name === c.tailor)?.price ?? Number(s.stitching) : 0);
/** "Navy, Cotton, stitched in size M by Master Aslam" */
export const choiceText = (c: Choice) => [c.colour, c.material, c.tailor ? `stitched in size ${c.size} by ${c.tailor}` : c.size && `size ${c.size}`].filter(Boolean).join(", ");
