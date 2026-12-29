"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { slowNet } from "@/lib/net";
/** The Badshahi Masjid behind the first screen. A picture is shown until the 3D view is ready, or when it cannot run. */
export function Masjid() {
  const canvas = useRef<HTMLCanvasElement>(null), [ready, setReady] = useState(false);
  useEffect(() => {
    let gone = false, stop: (() => void) | undefined;
    // The 3D scene is the biggest download, so the page itself comes first
    const begin = () => slowNet() ? undefined : import("@/scene/masjid").then(({ startMasjid }) => { if (gone || !canvas.current) return; stop = startMasjid(canvas.current, canvas.current.closest("section")!); setReady(true); }).catch(() => undefined);
    if (document.readyState === "complete") void begin(); else addEventListener("load", begin, { once: true });
    return () => { gone = true; removeEventListener("load", begin); stop?.(); };
  }, []);
  return <span className="masjid" data-ready={ready || undefined} aria-hidden="true">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <picture><source media="(max-width: 700px)" srcSet="/looks/masjid-phone.webp" /><img src="/looks/masjid.webp" alt="" fetchPriority="high" /></picture><canvas ref={canvas} /></span>;
}
/** The masjid behind the login pages, at the time of day the visitor just saw it. */
export function GateBack() {
  const [seen, setSeen] = useState<string | null>(null);
  useLayoutEffect(() => { try { setSeen(sessionStorage.getItem("masjid")); } catch { /* storage is off */ } }, []);
  return <picture className="gate-bg" aria-hidden="true">{!seen && <source media="(max-width: 700px)" srcSet="/looks/masjid-phone.webp" />}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={seen ?? "/looks/masjid.webp"} alt="" /></picture>;
}
