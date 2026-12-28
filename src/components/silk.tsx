"use client";
import { useEffect, useRef, useState } from "react";
/** An item as a sheet of silk that fills the screen. The normal picture stays underneath for screen readers and for browsers without 3D. */
export function Silk({ src, tone, name, moves }: { src?: string; tone?: string; name: string; moves: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), [ready, setReady] = useState(false), [held, setHeld] = useState(false);
  useEffect(() => {
    if (!moves) return;
    let stop: (() => void) | undefined, gone = false;
    import("@/scene/silk").then(({ startSilk }) => { if (!gone && canvas.current) stop = startSilk(canvas.current, { src, tone, onReady: () => setReady(true), onHold: () => setHeld(true) }); }).catch(() => undefined);
    return () => { gone = true; stop?.(); setReady(false); };
  }, [src, tone, moves]);
  return <div className={`silk ${tone ? "look" : ""}`} data-ready={ready || undefined} style={{ background: tone ?? (src ? undefined : "#d9a53a") }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {src && <img src={src} alt={name} draggable={false} />}<canvas ref={canvas} aria-hidden="true" />
    {ready && <p className="hint glass" data-gone={held || undefined}>Grab the cloth and move it</p>}
  </div>;
}
