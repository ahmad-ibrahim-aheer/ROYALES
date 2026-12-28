import { colourList, sizeList } from "./format";
import type { Settings } from "./settings";

type Offer = { colours: string; materials: string; sizes: string; stitch: boolean };
type Choice = { colour: string; material: string; size: string; tailor: string };

/** What is wrong with how an item was chosen, or nothing. The cart, the checkout and the item page all ask here. */
export function choiceProblem(item: Offer, c: Choice, s: Pick<Settings, "tailors">) {
  const wrong = (offered: string[], chosen: string) => (offered.length ? !offered.includes(chosen) : !!chosen);
  if (wrong(colourList(item.colours).map((x) => x.name), c.colour)) return "Choose a colour.";
  if (wrong(sizeList(item.materials), c.material)) return "Choose a material.";
  if (c.tailor && !(item.stitch && sizeList(s.tailors).includes(c.tailor))) return "Choose a tailor.";
  if (wrong(item.stitch && !c.tailor ? [] : sizeList(item.sizes), c.size)) return "Choose a size.";
}
/** The fixed price to stitch one piece, or 0 for unstitched cloth. */
export const tailoring = (c: Pick<Choice, "tailor">, s: Pick<Settings, "stitching">) => (c.tailor ? Number(s.stitching) : 0);
/** "Navy, Cotton, stitched in size M by Master Aslam" */
export const choiceText = (c: Choice) => [c.colour, c.material, c.tailor ? `stitched in size ${c.size} by ${c.tailor}` : c.size && `size ${c.size}`].filter(Boolean).join(", ");
