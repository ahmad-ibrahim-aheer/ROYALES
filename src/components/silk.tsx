"use client";
import { useEffect, useRef, useState } from "react";
import type { startSilk } from "@/scene/silk";
import { useDye } from "./choices";
/** An item as a sheet of cloth that fills the screen: plain in its colour, or with its photo. The normal picture stays underneath for screen readers and for browsers without 3D. */
export function Silk({ src: file, tone, name, moves }: { src?: string; tone?: string; name: string; moves: boolean }) {
  const src = tone ? undefined : file; // the folded pictures are only for the shop
  const canvas = useRef<HTMLCanvasElement>(null), cloth = useRef<ReturnType<typeof startSilk>>(undefined), [ready, setReady] = useState(false), [held, setHeld] = useState(false);
  const [picked] = useDye(), dye = tone && (picked ?? tone), now = useRef(dye);
  useEffect(() => { now.current = dye; if (dye) cloth.current?.dye(dye); }, [dye]);
  useEffect(() => {
    if (!moves) return;
    let gone = false;
    import("@/scene/silk").then(({ startSilk }) => { if (!gone && canvas.current) cloth.current = startSilk(canvas.current, { src, tone: now.current, onReady: () => setReady(true), onHold: () => setHeld(true) }); }).catch(() => undefined);
    return () => { gone = true; cloth.current?.stop(); cloth.current = undefined; setReady(false); };
  }, [src, moves]);
  return <div className="silk" data-ready={ready || undefined} style={{ background: dye ?? (src ? undefined : "#d9a53a") }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {src && <img src={src} alt={name} draggable={false} />}<canvas ref={canvas} aria-hidden="true" />
    {ready && <p className="hint glass" data-gone={held || undefined}>Grab the cloth and move it</p>}
  </div>;
}
