"use client";
import { useState } from "react";
import { colourList } from "@/lib/format";
/** The colours of a product in the admin panel: pick a colour and give it a name. */
export function ColourRows({ value }: { value: string }) {
  const [rows, setRows] = useState(() => colourList(value).map((c, id) => ({ id, ...c })));
  const set = (id: number, change: object) => setRows(rows.map((r) => (r.id === id ? { ...r, ...change } : r)));
  return <fieldset className="stack" style={{ gap: ".5rem" }}><legend className="label">Colours</legend>
    {rows.map((r, i) => <div className="row" key={r.id}><input type="color" aria-label={`Colour ${i + 1}`} value={r.hex} onChange={(e) => set(r.id, { hex: e.target.value })} /><input aria-label={`Name of colour ${i + 1}`} placeholder="Navy" value={r.name} maxLength={30} required className="grow" onChange={(e) => set(r.id, { name: e.target.value.replace(/[,#]/g, "") })} /><button type="button" className="link bad" onClick={() => setRows(rows.filter((x) => x !== r))}>Remove</button></div>)}
    <input type="hidden" name="colours" value={rows.map((r) => `${r.name.trim()} ${r.hex}`).join(",")} />
    {rows.length < 20 && <div><button type="button" className="btn line sm" onClick={() => setRows([...rows, { id: Math.max(-1, ...rows.map((r) => r.id)) + 1, name: "", hex: "#c8952e" }])}>Add a colour</button></div>}
    <small>The first colour is the one shown in the shop. Without a picture, the shop shows folded cloth in these colours.</small></fieldset>;
}
