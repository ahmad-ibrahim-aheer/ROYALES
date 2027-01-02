"use client";
import { useEffect } from "react";

const glass = ".lens, .glass:not(.side), .btn, .like, .liq > .blob";
/**
 * Liquid glass. Every glass element bends the real page behind it at its rim, like a thick piece of glass, and shows a
 * bright mirror picture of it along the edge. Works in Chrome, Edge and Android browsers. Others get blur and a bright rim from CSS.
 */
export function LiquidGlass() {
  useEffect(() => {
    // A soft light follows the pointer across glass buttons.
    const shine = (e: PointerEvent) => { const b = (e.target as Element).closest?.<HTMLElement>(".btn"); if (!b) return; const r = b.getBoundingClientRect(); b.style.setProperty("--mx", `${e.clientX - r.left}px`); b.style.setProperty("--my", `${e.clientY - r.top}px`); };
    addEventListener("pointermove", shine, { passive: true });
    const brands = (navigator as Navigator & { userAgentData?: { brands: { brand: string }[] } }).userAgentData?.brands, off = () => removeEventListener("pointermove", shine);
    if (!brands?.some((b) => b.brand === "Chromium") || matchMedia("(prefers-reduced-transparency: reduce)").matches) return off;
    const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"); svg.setAttribute("style", "position:absolute;width:0;height:0"); svg.setAttribute("aria-hidden", "true"); document.body.append(svg);
    document.documentElement.dataset.lens = "";
    // Elements of one size share one filter.
    const known = new Map<HTMLElement, string>(), filters = new Map<string, SVGFilterElement>(), late = new Map<HTMLElement, number>(); let n = 0;
    const picture = (w: number, h: number, dot: (i: number, x: number, y: number, d: Uint8ClampedArray) => void) => { const c = document.createElement("canvas"); c.width = Math.ceil(w / 2); c.height = Math.ceil(h / 2); const g = c.getContext("2d")!, d = g.createImageData(c.width, c.height); for (let y = 0, i = 0; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4) dot(i, x * 2 + 1 - w / 2, y * 2 + 1 - h / 2, d.data); g.putImageData(d, 0, 0); return c.toDataURL(); };
    const make = (w: number, h: number, r: number, blur: number) => {
      const rim = Math.min(30, h * 0.42, w * 0.42), bend = Math.min(80, rim * 2.6);
      /** How deep a point is inside the glass (0 at the edge, 1 past the rim) and which way the edge faces. */
      const at = (x: number, y: number) => { const qx = Math.abs(x) - (w / 2 - r), qy = Math.abs(y) - (h / 2 - r), ox = Math.max(qx, 0), oy = Math.max(qy, 0), o = Math.hypot(ox, oy), t = Math.min(1, Math.max(0, (r - o - Math.min(Math.max(qx, qy), 0)) / rim)); return { t, nx: Math.sign(x) * (o ? ox / o : qx > qy ? 1 : 0), ny: Math.sign(y) * (o ? oy / o : qx > qy ? 0 : 1) }; };
      // Red moves sideways, green moves up and down, strongest at the rim.
      const map = picture(w, h, (i, x, y, d) => { const { t, nx, ny } = at(x, y), m = 1 - Math.sqrt(1 - (1 - t) ** 2); d[i] = 128 - nx * m * 127; d[i + 1] = 128 - ny * m * 127; d[i + 2] = 128; d[i + 3] = 255; });
      // Where the mirror picture shows: a thin band, brightest towards the light at the top left and opposite to it.
      const band = picture(w, h, (i, x, y, d) => { const { t, nx, ny } = at(x, y); d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = 255 * Math.max(0, 1 - t / 0.6) ** 1.4 * (0.4 + 0.6 * ((nx + ny) ** 2 / 2)); });
      const f = document.createElementNS(NS, "filter"), add = (name: string, a: Record<string, string | number>, to: Element = f) => { const e = document.createElementNS(NS, name); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); to.append(e); return e; }, all = { x: 0, y: 0, width: w, height: h, preserveAspectRatio: "none" };
      for (const [k, v] of Object.entries({ id: `lens-${n++}`, x: 0, y: 0, width: w, height: h, filterUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" })) f.setAttribute(k, String(v));
      add("feImage", { href: map, ...all, result: "map" }); add("feImage", { href: band, ...all, result: "band" });
      add("feGaussianBlur", { in: "SourceGraphic", stdDeviation: blur, result: "soft" }); add("feDisplacementMap", { in: "soft", in2: "map", scale: bend, xChannelSelector: "R", yChannelSelector: "G", result: "bent" });
      add("feGaussianBlur", { in: "SourceGraphic", stdDeviation: 1.2, result: "near" }); add("feDisplacementMap", { in: "near", in2: "map", scale: bend * 1.9, xChannelSelector: "R", yChannelSelector: "G", result: "back" });
      add("feColorMatrix", { in: "back", type: "saturate", values: 1.15, result: "rich" }); const light = add("feComponentTransfer", { in: "rich", result: "lit" }); for (const c of ["R", "G", "B"]) add(`feFunc${c}`, { type: "linear", slope: 1.08, intercept: 0.07 }, light);
      add("feComposite", { in: "lit", in2: "band", operator: "in", result: "mirror" }); add("feComposite", { in: "mirror", in2: "bent", operator: "over" });
      svg.append(f); return f;
    };
    const tidy = () => { const used = new Set(known.values()); for (const [k, f] of filters) if (!used.has(k)) { f.remove(); filters.delete(k); } };
    // One new filter a frame, and only for glass near the screen, so that a phone is never stopped by them
    const todo = new Set<HTMLElement>(); let turn = 0;
    const work = () => { turn = 0; const size = filters.size; for (const el of todo) { todo.delete(el); build(el); if (filters.size > size) break; } if (todo.size) turn = requestAnimationFrame(work); };
    const ask = (el: HTMLElement) => { todo.add(el); turn ||= requestAnimationFrame(work); };
    const build = (el: HTMLElement) => {
      const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight); if (w < 8 || h < 8) return;
      const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2), blur = Number(el.dataset.blur ?? (el.matches(".blob") ? 0.5 : h < 90 ? 3 : 5)), key = `${w} ${h} ${r} ${blur}`; if (known.get(el) === key) return;
      if (!filters.has(key)) filters.set(key, make(w, h, r, blur));
      known.set(el, key); el.style.setProperty("--lens", `url(#${filters.get(key)!.id}) saturate(1.12)`); tidy();
    };
    // The sliding pill changes size on every frame, so it is measured again when it rests.
    const ro = new ResizeObserver((es) => es.forEach(({ target }) => { const el = target as HTMLElement; if (!known.get(el)) return ask(el); clearTimeout(late.get(el)); late.set(el, window.setTimeout(ask, 90, el)); }));
    const near = new IntersectionObserver((es) => es.forEach(({ target, isIntersecting }) => { if (isIntersecting) { near.unobserve(target); ro.observe(target); } }), { rootMargin: "400px" });
    const scan = () => { let gone = false; for (const el of known.keys()) if (!el.isConnected) { known.delete(el); late.delete(el); todo.delete(el); near.unobserve(el); ro.unobserve(el); gone = true; } if (gone) tidy(); document.querySelectorAll<HTMLElement>(glass).forEach((el) => { if (!known.has(el)) { known.set(el, ""); near.observe(el); } }); };
    scan(); let wait = 0; const mo = new MutationObserver(() => { cancelAnimationFrame(wait); wait = requestAnimationFrame(scan); }); mo.observe(document.body, { childList: true, subtree: true });
    return () => { off(); mo.disconnect(); ro.disconnect(); near.disconnect(); cancelAnimationFrame(wait); cancelAnimationFrame(turn); late.forEach((t) => clearTimeout(t)); for (const el of known.keys()) el.style.removeProperty("--lens"); delete document.documentElement.dataset.lens; svg.remove(); };
  }, []);
  return null;
}
