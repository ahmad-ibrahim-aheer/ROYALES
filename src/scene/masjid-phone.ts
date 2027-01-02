/** The moments of the day, from 0 (sunrise) to 1 (night), of the pictures in public/looks/masjid. scripts/masjid-phone.mjs takes them from the 3D model. */
export const TIMES = [0, 0.08, 0.16, 0.25, 0.34, 0.44, 0.54, 0.6, 0.66, 0.71, 0.76, 0.81, 0.87, 0.93, 1];
/** Night and morning come first, so that the whole day is there early and only gets smoother. */
const ORDER = [0, 14, 9, 4, 11, 7, 2, 12, 10, 6, 8, 5, 3, 13, 1], W = 682, H = 1477;
const SUN: [number, number[]][] = [[0, [239, 106, 44]], [0.14, [245, 154, 53]], [0.3, [255, 224, 138]], [1, [255, 240, 184]]];
const part = (a: number, b: number, x: number) => Math.min(1, Math.max(0, (x - a) / (b - a))), step = (a: number, b: number, x: number) => { const t = part(a, b, x); return t * t * (3 - 2 * t); };

/** The masjid for phones: the same day as in masjid.ts, blended from pictures, because building the 3D model stops a phone for seconds. Sun, moon and stars are drawn here. */
export function startPhoneMasjid(canvas: HTMLCanvasElement, section: HTMLElement, onReady: () => void, onFail: () => void) {
  const g = canvas.getContext("2d", { alpha: false }), layer = document.createElement("canvas"), s = layer.getContext("2d"); if (!g || !s) { onFail(); return () => undefined; }
  canvas.width = layer.width = W; canvas.height = layer.height = H;
  const views: ImageBitmap[] = [], stars = Array.from({ length: 300 }, () => [Math.random() * W, Math.random() * H * 0.68]), calm = matchMedia("(prefers-reduced-motion: reduce)").matches; let outline: ImageBitmap | undefined, now = 0, raf = 0, gone = false, ready = false;
  const sky = (p: number) => {
    const r = 0.1594 * (H / 2), m = step(0.78, 0.98, p); s.globalCompositeOperation = "source-over"; s.clearRect(0, 0, W, H);
    if (p < 0.6) { let i = 1; while (i < SUN.length - 1 && SUN[i][0] < p) i++; const [a, c] = SUN[i - 1], [b, d] = SUN[i], t = step(a, b, p); s.fillStyle = `rgb(${c.map((x, j) => Math.round(x + (d[j] - x) * t)).join()})`; s.beginPath(); s.arc(W / 2, (H / 2) * (1 - (-0.27 + 1.77 * step(-0.12, 0.56, p))), r, 0, 7); s.fill(); }
    if (p > 0.8) { s.fillStyle = `rgb(255 255 255 / ${step(0.8, 0.96, p) * 0.85})`; for (const [x, y] of stars) s.fillRect(x, y, 1.6, 1.6); }
    if (m > 0) { s.save(); s.translate(W * 0.81, (H / 2) * (0.92 - 0.12 * m)); s.rotate(0.5); s.scale(r * 0.42, r * 0.42); s.fillStyle = `rgb(243 234 210 / ${m})`; s.beginPath(); s.arc(0, 0, 1, -1.9, 1.9); s.arc(-0.62, 0, 0.98, 1.3, -1.3, true); s.fill(); s.restore(); }
    s.globalCompositeOperation = "destination-out"; s.drawImage(outline!, 0, 0, W, H); g.drawImage(layer, 0, 0);
  };
  const draw = () => {
    if (!ready) return; let a = 0, b = TIMES.length - 1; for (let i = 0; i < TIMES.length; i++) if (views[i]) { if (TIMES[i] <= now) a = i; else { b = i; break; } }
    g.globalAlpha = 1; g.drawImage(views[a], 0, 0, W, H); if (b > a) { g.globalAlpha = part(TIMES[a], TIMES[b], now); g.drawImage(views[b], 0, 0, W, H); g.globalAlpha = 1; }
    if (now < 0.6 || now > 0.78) sky(now); section.dataset.time = now > 0.71 ? "night" : "day";
  };
  const goal = () => { const r = section.getBoundingClientRect(); return part(0, Math.max(1, r.height - innerHeight), -r.top); };
  const loop = () => { raf = 0; const to = goal(), d = to - now; now = calm || Math.abs(d) < 0.0006 ? to : now + d * 0.18; draw(); if (now !== to) raf = requestAnimationFrame(loop); };
  const wake = () => { if (!raf && ready && !document.hidden) raf = requestAnimationFrame(loop); };
  const load = async (name: string | number) => { const r = await fetch(`/looks/masjid/${name}.webp`); if (!r.ok) throw Error(`${r.status}`); return createImageBitmap(await r.blob()); };
  const view = async (i: number) => { const v = await load(i); if (gone) return v.close(); views[i] = v; wake(); };
  void (async () => {
    try { const [o] = await Promise.all([load("outline"), ...ORDER.slice(0, 3).map(view)]); if (gone) return o.close(); outline = o; ready = true; draw(); onReady(); wake(); } catch { if (!gone) onFail(); return; }
    // the rest two at a time, so that the photos of the shop are not held up. One that does not arrive is skipped
    const rest = ORDER.slice(3), next = async (): Promise<void> => { const i = rest.shift(); if (i === undefined || gone) return; await view(i).catch(() => undefined); return next(); }; void next(); void next();
  })();
  // The login pages show the last view, see GateBack in components/masjid.tsx
  const keep = (e: Event) => { if (!ready || (e.type === "click" && !(e.target as Element).closest?.("a"))) return; try { sessionStorage.setItem("masjid", canvas.toDataURL("image/jpeg", 0.85)); } catch { /* storage is off or full: the sunrise picture is shown */ } };
  addEventListener("scroll", wake, { passive: true }); addEventListener("click", keep, true);
  return () => { gone = true; cancelAnimationFrame(raf); removeEventListener("scroll", wake); removeEventListener("click", keep, true); views.forEach((v) => v.close()); outline?.close(); };
}
