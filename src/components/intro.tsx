"use client";
import { useEffect, useRef, useState } from "react";
import { slowNet } from "@/lib/net";
/** Particles fly together into the ROYALE logo when someone first opens the site. Any click or key skips it. */
export function Intro() {
  const canvas = useRef<HTMLCanvasElement>(null), [done, setDone] = useState(false), [leaving, setLeaving] = useState(false);
  useEffect(() => {
    document.cookie = "intro=1; path=/; samesite=lax";
    const c = canvas.current, g = c?.getContext("2d"); let raf = 0, gone = false, end = 0; const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = () => { if (end) return; end = performance.now(); setLeaving(true); timers.push(setTimeout(() => setDone(true), 750)); };
    // too late for it when the page itself took long
    if (!c || !g || slowNet() || performance.now() > 3000 || matchMedia("(prefers-reduced-motion: reduce)").matches) { timers.push(setTimeout(finish, 0)); return () => timers.forEach(clearTimeout); }
    const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    addEventListener("pointerdown", finish); addEventListener("keydown", finish); timers.push(setTimeout(finish, 3800));
    void Promise.all([load("/brand/crown.svg"), load("/brand/wordmark.svg")]).then(([crown, word]) => {
      if (gone) return;
      const phone = innerWidth < 700, dpr = Math.min(devicePixelRatio, 2), W = (c.width = innerWidth * dpr), H = (c.height = innerHeight * dpr), logo = Math.min(W * 0.78, 760 * dpr), o = document.createElement("canvas"); o.width = W; o.height = H; const q = o.getContext("2d", { willReadFrequently: true })!;
      const wh = logo / 4.955, cw = logo * 0.34, chh = cw * 0.729, top = H / 2 - (chh + wh + logo * 0.05) / 2;
      const pts: { x: number; y: number; gold: boolean }[] = [], gap = Math.max(phone ? 3 : 2, Math.round((logo / 250) * (W < 900 * dpr ? 0.9 : 1)));
      const sample = (im: HTMLImageElement, x: number, y: number, w: number, h: number, gold: boolean) => { q.clearRect(0, 0, W, H); q.drawImage(im, x, y, w, h); const l = Math.floor(x), t = Math.floor(y), n = Math.ceil(w), m = Math.ceil(h), d = q.getImageData(l, t, n, m).data; for (let j = 0; j < m; j += gap) for (let i = 0; i < n; i += gap) if (d[(j * n + i) * 4 + 3] > 120) pts.push({ x: l + i, y: t + j, gold }); };
      sample(crown, (W - cw) / 2, top, cw, chh, true); sample(word, (W - logo) / 2, top + chh + logo * 0.05, logo, wh, false);
      const dots = pts.map((p) => { const a = Math.random() * 6.283, r = (0.35 + Math.random() * 0.75) * Math.max(W, H) * 0.6; return { ...p, sx: W / 2 + Math.cos(a) * r, sy: H / 2 + Math.sin(a) * r, wait: Math.random() * 0.45 + (p.x / W) * 0.25, a, s: gap * (0.55 + Math.random() * 0.35) }; });
      const start = performance.now(); timers.push(setTimeout(finish, 2300));
      const frame = (now: number) => {
        const t = (now - start) / 1000, out = end ? Math.min(1, (now - end) / 700) : 0; g.clearRect(0, 0, W, H);
        for (const d of dots) {
          const k = Math.min(1, Math.max(0, (t - d.wait) / 1.05)), e = 1 - (1 - k) ** 4, swirl = (1 - e) * 1.6, dx = (d.sx - d.x) * (1 - e), dy = (d.sy - d.y) * (1 - e);
          const x = d.x + dx * Math.cos(swirl) - dy * Math.sin(swirl) + Math.sin(now / 420 + d.a * 9) * gap * 0.18 + Math.cos(d.a) * out * out * W * 0.16, y = d.y + dx * Math.sin(swirl) + dy * Math.cos(swirl) - out * out * H * (0.1 + (d.a / 6.283) * 0.3);
          g.globalAlpha = Math.min(1, k * 2.2) * (1 - out); g.fillStyle = d.gold ? "#e0ac3b" : "#f4f4f4"; g.fillRect(x, y, d.s, d.s);
        }
        if (out < 1) raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }).catch(finish);
    return () => { gone = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); removeEventListener("pointerdown", finish); removeEventListener("keydown", finish); };
  }, []);
  return done ? null : <div className="intro" data-leaving={leaving || undefined} aria-hidden="true"><canvas ref={canvas} /></div>;
}
