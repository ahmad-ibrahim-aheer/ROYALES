/* eslint-disable @next/next/no-img-element */
import { looks } from "@/lib/looks";
type Pic = { art?: string | null; imageId?: string | null };
/** The picture of an item: its uploaded photo or a demo picture. Demo pictures are cut out, so they come with a colour to put behind them. */
export const pictureOf = (p: Pic) => p.imageId ? { src: `/img/${p.imageId}`, tone: undefined } : p.art && looks[p.art] ? { src: `/looks/${p.art}.webp`, tone: looks[p.art] } : undefined;
export function Window({ art, imageId, name, className = "" }: Pic & { name: string; className?: string }) {
  const pic = pictureOf({ art, imageId });
  return <span className={`window ${pic?.tone ? "look" : ""} ${className}`} style={{ background: pic?.tone }}>{pic ? <img src={pic.src} alt={name} loading="lazy" /> : <span className="initial" aria-hidden="true">{(name || "R")[0].toUpperCase()}</span>}</span>;
}
