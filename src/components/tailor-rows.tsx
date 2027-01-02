"use client";
import { useState } from "react";
import type { Tailor } from "@/lib/choice";
/** The tailors in the admin panel: name, details and a price of their own. */
export function TailorRows({ value }: { value: Tailor[] }) {
  const [rows, setRows] = useState(() => value.map((t, id) => ({ id, ...t, price: t.price?.toString() ?? "" })));
  const set = (id: number, change: object) => setRows(rows.map((r) => (r.id === id ? { ...r, ...change } : r)));
  return <div className="stack">
    {rows.map((r, i) => <fieldset className="tailor" key={r.id}><legend className="label">Tailor {i + 1}</legend>
      <div className="two"><label className="field">Name<input value={r.name} maxLength={60} required placeholder="Master Aslam" onChange={(e) => set(r.id, { name: e.target.value })} /></label><label className="field">Own price in rupees<input type="number" min={0} max={1000000} value={r.price} placeholder="Same as the normal price" onChange={(e) => set(r.id, { price: e.target.value })} /></label></div>
      <label className="field">Details for customers<input value={r.about} maxLength={200} placeholder="For example: ready in 5 days" onChange={(e) => set(r.id, { about: e.target.value })} /></label>
      <div><button type="button" className="link bad" aria-label={`Remove tailor ${i + 1}`} onClick={() => setRows(rows.filter((x) => x !== r))}>Remove</button></div></fieldset>)}
    <input type="hidden" name="tailors" value={JSON.stringify(rows.map(({ name, price, about }) => ({ name, about, price: price === "" ? null : Number(price) })))} />
    {rows.length < 20 && <div><button type="button" className="btn line sm" onClick={() => setRows([...rows, { id: Math.max(-1, ...rows.map((r) => r.id)) + 1, name: "", about: "", price: "" }])}>Add a tailor</button></div>}
  </div>;
}
