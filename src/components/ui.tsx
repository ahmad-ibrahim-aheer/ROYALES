import Link from "next/link";
import type { Product } from "@/lib/catalog";
import { cities, plural, rs, statusLabel, stockState } from "@/lib/format";
import { policyLinks } from "@/lib/policy-links";
import { Window } from "./art";
import { ViewTransition } from "react";
import { LikeButton, PasswordInput } from "./client";

export const Price = ({ p, big }: { p: { price: number; final: number; off: number }; big?: boolean }) => (
  <p className={`price nums ${big ? "big" : ""}`}>
    {p.off > 0 ? <><span className="now">{rs(p.final)}</span><del><span className="sr">Before </span>{rs(p.price)}</del></> : rs(p.price)}
  </p>
);
export const ProductCard = ({ p, liked, first }: { p: Product; liked: boolean; first?: boolean }) => (
  <li className="card">
    <div className="pic">
      <ViewTransition name={`item-${p.id}`} share="morph" default="none"><Window art={p.art} imageId={p.imageId} colours={p.colours} name={p.name} first={first} /></ViewTransition>
      {p.stock === 0 ? <span className="tag">{stockState(p)}</span> : p.off > 0 && <span className="tag">{p.off}% off</span>}
      <LikeButton id={p.id} liked={liked} count={p.likes} />
    </div>
    <div className="card-t"><h3><Link href={`/p/${p.slug}`}>{p.name}</Link></h3><Price p={p} /></div>
  </li>
);
export const ProductGrid = ({ items, liked, top }: { items: Product[]; liked: Set<number>; top?: boolean }) => (
  <ul className="grid">{items.map((p, i) => <ProductCard key={p.id} p={p} liked={liked.has(p.id)} first={top && i < 2} />)}</ul>
);
export const Field = ({ label, name, hint, as, ...rest }: { label: string; name: string; hint?: string; as?: "textarea" } & React.InputHTMLAttributes<HTMLInputElement>) => {
  const id = `f-${name}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {as ? <textarea id={id} name={name} {...(rest as object)} aria-describedby={hint && `${id}-h`} /> : rest.type === "password" ? <PasswordInput id={id} name={name} {...rest} aria-describedby={hint && `${id}-h`} /> : <input id={id} name={name} {...rest} aria-describedby={hint && `${id}-h`} />}
      {hint && <small id={`${id}-h`}>{hint}</small>}
    </div>
  );
};
export const CityField = ({ value }: { value?: string }) => (
  <div className="field"><label htmlFor="f-city">City</label>
    <select id="f-city" name="city" defaultValue={value ?? ""} required>{!value && <option value="" disabled>Choose your city</option>}{cities.map((c) => <option key={c}>{c}</option>)}</select></div>
);
const tone: Record<string, string> = { delivered: "good", paid: "good", cancelled: "bad", rejected: "bad", submitted: "wait", pending: "wait" };
export const Status = ({ s }: { s: string }) => <span className={`status ${tone[s] ?? ""}`}>{statusLabel[s] ?? s}</span>;
export const PolicyLinks = () => <nav className="stack" aria-label="Privacy and policies"><h2>Privacy and policies</h2><ul className="row">{policyLinks.map(([slug, label]) => <li key={slug}><Link className="btn line sm" href={`/policies/${slug}`}>{label}</Link></li>)}</ul></nav>;
export const Empty = ({ text, href, action }: { text: string; href?: string; action?: string }) => (
  <div className="empty"><p>{text}</p>{href && <Link className="btn line" href={href}>{action}</Link>}</div>
);

/* Charts: one colour per chart, a tooltip on every mark, and real text values. */
export function Bars({ rows, unit }: { rows: { label: string; value: number; href?: string }[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="muted">Nothing here yet for these dates.</p>;
  return <ul className="bars">{rows.map((r) => (
    <li key={r.label} title={`${r.label}: ${plural(r.value, unit)}`}>
      <span>{r.href ? <Link href={r.href}>{r.label}</Link> : r.label}</span><span><span className="bar" style={{ width: `${(r.value / max) * 100}%` }} /></span><span className="r">{r.value}</span>
    </li>))}</ul>;
}
export function Heat({ rows, cols, get }: { rows: { id: number; name: string }[]; cols: string[]; get: (id: number, col: string) => number }) {
  const max = Math.max(1, ...rows.flatMap((r) => cols.map((c) => get(r.id, c))));
  return <div className="scroll"><table className="heat">
    <thead><tr><th scope="col"><span className="sr">Item</span></th>{cols.map((c) => <th scope="col" key={c}>{c}</th>)}</tr></thead>
    <tbody>{rows.map((r) => <tr key={r.id}><th scope="row">{r.name}</th>{cols.map((c) => {
      const v = get(r.id, c), share = Math.round((v / max) * 100);
      return <td key={c} title={`${r.name} in ${c}: ${plural(v, "like")}`}><span style={{ background: v ? `color-mix(in oklab, var(--gold) ${Math.max(18, share)}%, var(--card))` : "var(--soft)", color: share > 60 ? "var(--black)" : "var(--ink)" }}>{v || "–"}</span></td>;
    })}</tr>)}</tbody></table></div>;
}
