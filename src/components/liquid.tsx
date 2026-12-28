"use client";
import { useEffect, useRef } from "react";

/**
 * A bar with one floating glass pill. The pill flows to the chosen item, stretches while it moves, and can be
 * picked up and slid along the bar with a finger or mouse, like the tab bar on an iPhone. A bar that is wider than the
 * screen can still be swiped, and it moves along by itself when the pill is slid to its edge.
 * The items stay normal links, buttons or radio labels, so the keyboard and screen readers work as usual.
 */
export function Liquid({ as: Tag = "nav", className = "", label, children, slide = true }: { as?: "nav" | "div"; className?: string; label?: string; children: React.ReactNode; slide?: boolean }) {
  const bar = useRef<HTMLElement>(null), drop = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = bar.current!, i = drop.current!, calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const items = () => [...el.querySelectorAll<HTMLElement>("a, button, label")].filter((x) => x.offsetWidth > 0);
    const chosen = () => items().find((x) => (x.ariaCurrent && x.ariaCurrent !== "false") || x.ariaPressed === "true" || x.querySelector(":checked"));
    const at = { x: 0, y: 0, w: 0, h: 0 }, to = { ...at }, v = { x: 0, y: 0, w: 0, h: 0 }, keys = ["x", "y", "w", "h"] as const;
    let raf = 0, last = 0, shown = false, held = false, lift = 0, from = 0, off = 0, pressed = false, swallow = false, near: HTMLElement | undefined, asked = 0, over = false, finger = 0;
    const place = (x: HTMLElement) => { const b = el.getBoundingClientRect(), r = x.getBoundingClientRect(); return { x: r.left - b.left - el.clientLeft + el.scrollLeft, y: r.top - b.top - el.clientTop + el.scrollTop, w: r.width, h: r.height }; };
    /** Where the items begin and end. The bar itself also counts the pill, which can stick out. */
    const ends = () => { const all = items(), a = place(all[0]), b = place(all[all.length - 1]); return { from: a.x, to: b.x + b.w }; };
    /** Puts the pill under the finger and marks the item it would choose. */
    const follow = () => {
      const { from: min, to: end } = ends(), max = end - to.w, want = finger - off + el.scrollLeft; to.x = want < min ? min + (want - min) * 0.25 : want > max ? max + (want - max) * 0.25 : want;
      const n = nearest(to.x + to.w / 2); mark(n); if (n) { const p = place(n); to.w = p.w; to.h = p.h; to.y = p.y; }
    };
    const paint = () => {
      const s = Math.hypot(v.x, v.y), side = Math.abs(v.x) >= Math.abs(v.y), k = Math.min(0.28, s * 0.00016), up = 1 + lift * 0.1;
      i.style.width = `${at.w}px`; i.style.height = `${at.h}px`; i.style.transform = `translate(${at.x}px,${at.y}px) scale(${up * (side ? 1 + k : 1 - k * 0.6)},${up * (side ? 1 - k * 0.6 : 1 + k)})`;
    };
    const tick = (now: number) => {
      raf = 0; const dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now; let busy = held;
      if (held && over) { const left = at.x - el.scrollLeft, right = left + at.w - el.clientWidth, was = el.scrollLeft; el.scrollLeft += left < 8 ? -dt * 420 : right > -8 ? dt * 420 : 0; if (el.scrollLeft !== was) follow(); }
      for (let n = 0; n < 2; n++) for (const k of keys) { const stiff = held && k === "x" ? 900 : 330, damp = held && k === "x" ? 48 : 27; v[k] += ((to[k] - at[k]) * stiff - v[k] * damp) * (dt / 2); at[k] += v[k] * (dt / 2); if (Math.abs(v[k]) > 2 || Math.abs(to[k] - at[k]) > 0.2) busy = true; }
      lift += ((held ? 1 : 0) - lift) * Math.min(1, dt * 14); if (lift > 0.01) busy = true; else lift = 0;
      if (!busy) for (const k of keys) { at[k] = to[k]; v[k] = 0; } paint(); if (busy) raf = requestAnimationFrame(tick);
    };
    const go = () => { if (calm) { Object.assign(at, to); paint(); } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
    const aim = (x?: HTMLElement) => {
      el.toggleAttribute("data-pill", !!x); if (!x) { shown = false; return; }
      const { from: a, to: b } = ends(); over = b - a > el.clientWidth; el.toggleAttribute("data-over", over);
      Object.assign(to, place(x)); i.style.borderRadius = getComputedStyle(x).borderRadius; if (!shown) { shown = true; Object.assign(at, to); paint(); if (over) el.scrollLeft = to.x + to.w / 2 - el.clientWidth / 2; } else if (over) el.scrollTo({ left: to.x + to.w / 2 - el.clientWidth / 2, behavior: calm ? "auto" : "smooth" }); go();
    };
    const sync = () => { if (!held) { clearTimeout(asked); aim(chosen()); } };
    const mark = (x?: HTMLElement) => { if (near === x) return; near?.removeAttribute("data-near"); near = x; near?.setAttribute("data-near", ""); };
    const nearest = (x: number) => { let best: HTMLElement | undefined, d = 1e9; for (const it of items()) { const p = place(it), q = Math.abs(p.x + p.w / 2 - x); if (q < d) { d = q; best = it; } } return best; };
    // Moves at once when an item is tapped. If nothing was chosen after a while, the pill flows back.
    const click = (e: MouseEvent) => {
      if (swallow && e.isTrusted) { swallow = false; e.preventDefault(); e.stopPropagation(); return; }
      const x = (e.target as Element).closest<HTMLElement>("a, button, label"); if (!x || !el.contains(x) || e.ctrlKey || e.metaKey || e.shiftKey) return; if (shown || chosen()) { aim(x); clearTimeout(asked); asked = window.setTimeout(sync, 4000); }
    };
    const down = (e: PointerEvent) => { swallow = false; if (!slide || e.button || !shown) return; const x = e.clientX - el.getBoundingClientRect().left + el.scrollLeft, on = x > to.x && x < to.x + to.w; if (over && !on) return; pressed = true; from = e.clientX; off = on ? x - to.x : to.w / 2; };
    const move = (e: PointerEvent) => {
      if (!pressed) return; if (!held) { if (Math.abs(e.clientX - from) < 7) return; held = true; el.setPointerCapture(e.pointerId); el.setAttribute("data-held", ""); }
      finger = e.clientX - el.getBoundingClientRect().left; follow(); go();
    };
    const up = () => { pressed = false; if (!held) return; held = false; el.removeAttribute("data-held"); const x = near; mark(); swallow = true; setTimeout(() => { swallow = false; }, 60); if (x && x !== chosen()) { aim(x); asked = window.setTimeout(sync, 4000); x.click(); } else sync(); };
    const cancel = () => { pressed = held = false; el.removeAttribute("data-held"); mark(); sync(); }, still = (e: Event) => e.preventDefault();
    const mo = new MutationObserver((m) => { if (m.some((x) => x.target !== i && x.target !== el)) sync(); else if (m.some((x) => x.type === "childList")) sync(); }); mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-current", "aria-pressed", "open"] });
    const ro = new ResizeObserver(() => { shown = false; sync(); }); ro.observe(el);
    el.addEventListener("click", click, true); el.addEventListener("change", sync); el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", cancel); el.addEventListener("dragstart", still);
    void document.fonts?.ready.then(() => { shown = false; sync(); }); sync();
    return () => { cancelAnimationFrame(raf); clearTimeout(asked); mo.disconnect(); ro.disconnect(); el.removeEventListener("click", click, true); el.removeEventListener("change", sync); el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", cancel); el.removeEventListener("dragstart", still); };
  }, [slide]);
  return <Tag ref={bar as React.RefObject<HTMLDivElement>} className={`liq ${className}`} aria-label={label} role={Tag === "div" && label ? "group" : undefined}><i className="blob" ref={drop} aria-hidden="true" />{children}</Tag>;
}
