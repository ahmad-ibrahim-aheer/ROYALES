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
/** The picture that moves as silk: the chosen photo, or else the first. Null is plain cloth in its colour, undefined is no silk view. */
export const silkOf = (p: { imageId: string | null; photos: string[]; silkId: string | null; cloth: boolean }) => (!p.cloth ? undefined : p.silkId && [p.imageId, ...p.photos].includes(p.silkId) ? p.silkId : p.imageId);
export type Slide = { src: string; dyed?: boolean; edge?: boolean };
/** All pictures of an item: its photos, or cloth from every side until there are photos. */
export const slidesOf = (p: Pic & { photos: string[]; cloth: boolean }): Slide[] => {
  const pic = pictureOf(p);
  if (p.imageId || !pic) return [p.imageId, ...p.photos].flatMap((id) => (id ? [{ src: `/img/${id}` }] : []));
  const first = { src: pic.src, dyed: true };
  return p.cloth ? [first, ...folds.map((f) => ({ src: `/looks/${f}.webp`, dyed: true })).filter((s) => s.src !== first.src), { src: "/looks/flat.webp", dyed: true, edge: true }] : [first];
};
/** Smaller copies of an uploaded photo, so that a phone does not load the big one. */
export const sizesOf = (src: string, sizes: string) => (src.startsWith("/img/") ? { srcSet: `${src}?w=480 480w, ${src}?w=800 800w, ${src} 1200w`, sizes } : {});
/** `first` is for pictures at the top of a page, which should not wait. */
export function Window({ name, className = "", first, ...p }: Pic & { name: string; className?: string; first?: boolean }) {
  const pic = pictureOf(p);
  return <span className={`window ${pic?.tone ? "dyed" : ""} ${className}`} style={{ background: pic?.tone }}>{pic ? <img src={pic.src} {...sizesOf(pic.src, `${first ? "" : "auto, "}(max-width: 860px) 50vw, 340px`)} alt={name} loading={first ? "eager" : "lazy"} /> : <span className="initial" aria-hidden="true">{(name || "R")[0].toUpperCase()}</span>}</span>;
}
