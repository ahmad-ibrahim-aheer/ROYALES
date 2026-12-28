/* eslint-disable @next/next/no-img-element */
import { colourList } from "@/lib/format";
type Pic = { art?: string | null; imageId?: string | null; colours?: string; tone?: string };
const folds = ["satin", "drape", "swirl"];
/** The picture of an item: its uploaded photo, or folded cloth. The folds are grey pictures that take on the dye behind them. */
export const pictureOf = ({ art, imageId, colours = "", tone }: Pic) => {
  if (imageId) return { src: `/img/${imageId}`, tone: undefined };
  const fold = art && folds.includes(art) ? art : colours && "satin";
  return fold ? { src: `/looks/${fold}.webp`, tone: tone ?? colourList(colours)[0]?.hex ?? "#c8952e" } : undefined;
};
export function Window({ name, className = "", ...p }: Pic & { name: string; className?: string }) {
  const pic = pictureOf(p);
  return <span className={`window ${pic?.tone ? "dyed" : ""} ${className}`} style={{ background: pic?.tone }}>{pic ? <img src={pic.src} alt={name} loading="lazy" /> : <span className="initial" aria-hidden="true">{(name || "R")[0].toUpperCase()}</span>}</span>;
}
