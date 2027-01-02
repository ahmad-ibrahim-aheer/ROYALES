"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { slowNet } from "@/lib/net";
import { startPhoneMasjid } from "@/scene/masjid-phone";
/** The Badshahi Masjid behind the first screen. A picture is shown until the moving view is ready, or when it cannot run. Phones blend pictures of the 3D model instead of building it. */
export function Masjid() {
  const canvas = useRef<HTMLCanvasElement>(null), [ready, setReady] = useState(false);
  useEffect(() => {
    let gone = false, stop: (() => void) | undefined; const box = canvas.current!.closest("section")!;
    // Without a moving view there is nothing to scroll through, so the first screen gets its normal height
    const still = () => { if (!gone && scrollY < 50) box.dataset.still = ""; };
    if (slowNet()) { still(); return; }
    if (matchMedia("(max-width: 700px)").matches) { stop = startPhoneMasjid(canvas.current!, box, () => setReady(true), still); return stop; }
    // The 3D scene is the biggest download, so the page itself comes first
    const begin = () => import("@/scene/masjid").then(({ startMasjid }) => { if (gone || !canvas.current) return; stop = startMasjid(canvas.current, box); setReady(true); }).catch(still);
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
