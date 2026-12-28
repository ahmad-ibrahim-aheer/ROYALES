"use client";
import { useEffect, useRef, useState } from "react";
/** Line over fine vertical lines, with a marker that follows the mouse, a finger or the arrow keys. */
export function Plot({ rows, label }: { rows: { label: string; value: number; text: string }[]; label: string }) {
  const best = rows.reduce((b, r, i) => (r.value > rows[b].value ? i : b), rows.length - 1);
  const [at, setAt] = useState(0), [live, setLive] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => { const t = setTimeout(() => setAt(best), 350); return () => clearTimeout(t); }, [best]);
  const max = Math.max(1, ...rows.map((r) => r.value)), unit = 10 ** Math.floor(Math.log10(max)), top = [1, 2, 4, 5, 8, 10].map((n) => n * unit).find((n) => n >= max)!;
  const last = Math.max(1, rows.length - 1), n = Math.min(at, rows.length - 1), X = (i: number) => (i / last) * 100, Y = (v: number) => (v / top) * 100, now = rows[n];
  const between = (x: number) => { const p = (x / 100) * last, i = Math.min(rows.length - 1, Math.floor(p)), j = Math.min(rows.length - 1, i + 1); return rows[i].value + (rows[j].value - rows[i].value) * (p - i); };
  const move = (x: number) => { const r = box.current!.getBoundingClientRect(); setLive(true); setAt(Math.round(Math.min(1, Math.max(0, (x - r.left) / r.width)) * last)); };
  const every = Math.ceil(rows.length / 7), fine = Array.from({ length: 111 }, (_, i) => (i / 110) * 100);
  return <div ref={box} className="plot" data-live={live || undefined} tabIndex={0} role="slider" aria-label={label} aria-valuemin={0} aria-valuemax={rows.length - 1} aria-valuenow={n} aria-valuetext={`${now.label}: ${now.text}`}
    onPointerMove={(e) => move(e.clientX)} onPointerDown={(e) => move(e.clientX)} onKeyDown={(e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setLive(true); setAt(Math.min(rows.length - 1, Math.max(0, n + d))); } }}>
    {[0, 0.25, 0.5, 0.75, 1].map((k) => <span key={k} className="y nums" style={{ bottom: `${k * 100}%` }}>{Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(top * k)}</span>)}
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path className="hatch" d={fine.map((x) => `M${x.toFixed(2)} 100V${(100 - Y(between(x))).toFixed(2)}`).join("")} /><path className="top-line" d={rows.map((r, i) => `${i ? "L" : "M"}${X(i).toFixed(2)} ${(100 - Y(r.value)).toFixed(2)}`).join("")} /></svg>
    <span className="pin" style={{ left: `${X(n)}%`, height: `${Y(now.value)}%` }} />
    <span className="pin-tip" style={{ left: `clamp(4.5rem, ${X(n)}%, calc(100% - 5rem))`, bottom: `calc(${Y(now.value)}% + 14px)` }}>{now.label}<br /><b className="nums">{now.text}</b></span>
    {rows.map((r, i) => (rows.length < 9 || i % every === 0) && (i === 0 || i === last || last - i >= every * 0.6) && <span key={i} className={`x ${i === last ? "end" : ""}`} style={{ left: `${X(i)}%`, ...(i === 0 ? { translate: "0" } : {}) }}>{r.label}</span>)}
  </div>;
}
