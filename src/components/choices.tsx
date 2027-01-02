"use client";
import { createContext, useContext, useState } from "react";
import { stitchPrice } from "@/lib/choice";
import { rs } from "@/lib/format";

/** The colour a visitor picked, shared by the form and the cloth behind it. */
const Dye = createContext<[string | undefined, (hex: string) => void]>([undefined, () => {}]);
export const useDye = () => useContext(Dye);
export const DyeRoom = ({ children }: { children: React.ReactNode }) => <Dye value={useState<string>()}>{children}</Dye>;

const Pick = ({ legend, name, options, only }: { legend: string; name: string; options: string[]; only?: boolean }) => (
  <fieldset className="sizes"><legend>{legend}</legend>{options.map((x) => <label key={x}><input type="radio" name={name} value={x} defaultChecked={only && options.length === 1} required />{x}</label>)}</fieldset>
);
/** Colour and material first, then the cloth as it is or stitched. The server checks everything again. */
export function Choices({ colours, materials, sizes, tailors, price, max }: { colours: { name: string; hex: string }[]; materials: string[]; sizes: string[]; tailors: { name: string; price: number; about: string }[]; price: number; max: number }) {
  const [, dye] = useDye(), [colour, setColour] = useState(colours[0]?.name), [sewnFor, setSewn] = useState(false), [who, setWho] = useState(tailors.length === 1 ? tailors[0].name : ""), [qty, setQty] = useState(1);
  // Stitching can be turned off while the page is open
  const sewn = sewnFor && tailors.length > 0, tailor = tailors.find((t) => t.name === who), from = tailors.length > 0 && stitchPrice(tailors), fee = tailor?.price ?? (tailors.every((t) => t.price === tailors[0].price) ? tailors[0]?.price : undefined);
  return <>
    {colours.length > 0 && <fieldset className="dyes"><legend>Colour: <strong>{colour}</strong></legend>{colours.map((c) => <label key={c.name} title={c.name}><input type="radio" name="colour" value={c.name} aria-label={c.name} checked={c.name === colour} onChange={() => { setColour(c.name); dye(c.hex); }} /><span style={{ background: c.hex }} /></label>)}</fieldset>}
    {materials.length > 0 && <Pick legend="Material" name="material" options={materials} only />}
    {tailors.length > 0 && <fieldset className="sizes halves"><legend>Stitching</legend>
      <label><input type="radio" name="stitched" value="no" checked={!sewn} onChange={() => setSewn(false)} /><span><span>Unstitched</span><br /><span className="small">Cloth only</span></span></label>
      <label><input type="radio" name="stitched" value="yes" checked={sewn} onChange={() => setSewn(true)} /><span><span>Stitched</span><br /><span className="small nums">+ {from}</span></span></label></fieldset>}
    {sizes.length > 0 && (!tailors.length || sewn) && <Pick legend="Size" name="size" options={sizes} />}
    {sewn && <fieldset className="sizes tailors"><legend>Tailor</legend>{tailors.map((t) => <label key={t.name}><input type="radio" name="tailor" value={t.name} checked={t.name === who} onChange={() => setWho(t.name)} required /><span><span>{t.name}</span>{from && from.startsWith("from") && <span className="small nums">{rs(t.price)}</span>}{t.about && <span className="small">{t.about}</span>}</span></label>)}</fieldset>}
    <label className="field">Quantity<input name="qty" type="number" min={1} max={max} value={qty || ""} onChange={(e) => setQty(e.target.valueAsNumber || 0)} required style={{ width: "6rem" }} /></label>
    {sewn && fee !== undefined && <div className="sum nums" aria-live="polite"><div><span>Cloth</span><span>{rs(price * qty)}</span></div><div><span>Tailoring</span><span>{rs(fee * qty)}</span></div><div className="total"><span>Total</span><span>{rs((price + fee) * qty)}</span></div></div>}
  </>;
}
