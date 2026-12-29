"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { sizesOf, type Slide } from "./art";
import { useDye } from "./choices";
import { Icon } from "./icons";
import { Silk } from "./silk";

/** The cut edge of the cloth, with the name of the shop woven into it. */
const Edge = () => <svg className="edge" viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(0 96) rotate(-43.83)">
  <rect x="-10" y="-5.2" width="160" height="3.6" fill="#26361f" /><path d="M-10-4.900h160M-10-1.900h160" stroke="#b9963f" strokeWidth=".15" />
  <text y="-2.600" fontSize="2.200" fill="#d9b95c" textLength="132" x="2">ROYALE ❖❖❖ Fine unstitched cloth ❖❖❖ ROYALE ❖❖❖ Fine unstitched cloth ❖❖❖ ROYALE</text></g></svg>;
const Picture = ({ s, tone, alt, sizes, first }: { s: Slide; tone?: string; alt: string; sizes?: string; first?: boolean }) => <span className={`window ${s.dyed ? "dyed" : ""} ${s.edge ? "cut" : ""}`} style={{ background: s.dyed ? tone : undefined }}><img src={s.src} {...(sizes && sizesOf(s.src, sizes))} alt={alt} loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : undefined} draggable={false} /></span>;

/** The pictures of an item: slide with a finger, the arrows or the small pictures, and look closer. Cloth without photos is shown in the colour that is picked.
 * `silk` is the one picture that can also be seen as moving cloth; null is plain cloth in the picked colour. */
export function Gallery({ slides, silk, tone, name }: { slides: Slide[]; silk?: string | null; tone?: string; name: string }) {
  const track = useRef<HTMLDivElement>(null), close = useRef<HTMLDialogElement>(null), goal = useRef(0), from = useRef<number>(undefined), rest = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [moving, setMoving] = useState(false), [failed, setFailed] = useState(false), [at, setAt] = useState(0), [big, setBig] = useState(false), [spot, setSpot] = useState("50% 50%"), [picked] = useDye(), dye = picked ?? tone, many = slides.length > 1;
  const go = (i: number) => { goal.current = (i + slides.length) % slides.length; track.current!.scrollTo({ left: goal.current * track.current!.clientWidth }); };
  const slid = () => { const t = track.current!, i = Math.round(t.scrollLeft / t.clientWidth); setAt(i); clearTimeout(rest.current); rest.current = setTimeout(() => { goal.current = i; }, 150); };
  const look = (e: React.PointerEvent | React.MouseEvent) => { const b = e.currentTarget.getBoundingClientRect(); setSpot(`${((e.clientX - b.left) / b.width) * 100}% ${((e.clientY - b.top) / b.height) * 100}%`); };
  const show = (s: Slide, i: number, alt: string, sizes?: string, first?: boolean) => <div className="shot" key={i}><Picture s={s} tone={dye} alt={alt} sizes={sizes} first={first} />{s.edge && <Edge />}</div>;
  return <div className="gallery" role="group" aria-label={`Pictures of ${name}`}>
    {/* the buttons lie over the pictures, so a swipe that starts on a button is followed by hand */}
    <div className="stage" onTouchStart={(e) => { from.current = (e.target as Element).closest(".round") ? e.touches[0].clientX : undefined; }} onTouchEnd={(e) => { const d = from.current === undefined ? 0 : e.changedTouches[0].clientX - from.current; if (many && !moving && Math.abs(d) > 40) go(goal.current - Math.sign(d)); }}><div className="track" ref={track} onScroll={slid} tabIndex={0} inert={moving}>{slides.map((s, i) => show(s, i, `${name}, picture ${i + 1} of ${slides.length}`, "(max-width: 860px) 100vw, 600px", i === 0))}</div>
      {moving && <Silk src={silk ?? undefined} tone={silk ? undefined : dye ?? "#d9a53a"} onFail={() => { setMoving(false); setFailed(true); }} />}
      <div className="views"><button type="button" className="round" aria-label="Look closer" title="Look closer" disabled={moving} onClick={() => { setBig(false); close.current!.showModal(); }}><Icon name="zoom" /></button>
        {silk !== undefined && !failed && <><button type="button" className="round" aria-label="Silk view" title="Silk view" aria-pressed={moving} onClick={() => setMoving(true)}><Icon name="silk" /></button><button type="button" className="round" aria-label="Simple view" title="Simple view" aria-pressed={!moving} onClick={() => setMoving(false)}><Icon name="picture" /></button></>}</div>
      {many && !moving && <><button type="button" className="round dark prev" aria-label="Picture before" onClick={() => go(goal.current - 1)}><Icon name="back" /></button><button type="button" className="round dark next" aria-label="Next picture" onClick={() => go(goal.current + 1)}><Icon name="next" /></button></>}</div>
    {failed && <p className="small muted" role="status">This browser cannot show the silk view.</p>}
    {many && <div className="thumbs" data-off={moving || undefined}>{slides.map((s, i) => <button type="button" key={i} aria-label={`Picture ${i + 1}`} aria-current={i === at || undefined} onClick={() => go(i)}>{show(s, i, "", "90px")}</button>)}</div>}
    <dialog ref={close} className="closer" aria-label={`${name}, close up`}>
      <div data-big={big || undefined} onClick={(e) => { look(e); setBig(!big); }} onPointerMove={(e) => { if (big) look(e); }}><div style={{ transformOrigin: spot }}>{show(slides[at], at, name)}</div></div>
      <button type="button" className="round dark" aria-label="Close" onClick={() => close.current!.close()}><Icon name="close" /></button></dialog>
  </div>;
}
