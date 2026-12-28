"use client";
import { useEffect, useRef, useState } from "react";
import type { startSilk } from "@/scene/silk";

/** One picture of an item as cloth that can be grabbed, or plain cloth in a colour. It lies over the pictures of the item. */
export function Silk({ src, tone, onFail }: { src?: string; tone?: string; onFail: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), cloth = useRef<ReturnType<typeof startSilk>>(undefined), now = useRef(tone), fail = useRef(onFail), [ready, setReady] = useState(false), [held, setHeld] = useState(false);
  useEffect(() => { now.current = tone; if (tone) cloth.current?.dye(tone); }, [tone]);
  useEffect(() => {
    let gone = false;
    import("@/scene/silk").then(({ startSilk }) => { if (!gone && canvas.current) cloth.current = startSilk(canvas.current, { src, tone: now.current, onReady: () => setReady(true), onHold: () => setHeld(true) }); }).catch(() => { if (!gone) fail.current(); });
    return () => { gone = true; cloth.current?.stop(); cloth.current = undefined; };
  }, [src]);
  return <div className="silk" data-ready={ready || undefined} style={src ? undefined : { background: tone }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {src && <img src={src} alt="" draggable={false} />}<canvas ref={canvas} aria-hidden="true" />
    {ready && <p className="hint glass" data-gone={held || undefined}>Grab the cloth and move it</p>}
  </div>;
}
