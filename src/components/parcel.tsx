"use client";
import { useState } from "react";
import { orderNo } from "@/lib/format";
import { Icon } from "./icons";

/** For the customer: compares the number on the parcel with the number of the order. */
export function MatchParcel({ number }: { number: string }) {
  const [same, setSame] = useState<boolean>();
  return <section className="box stack" id="parcel"><h2>Check your parcel</h2><p>This number is also on your parcel: <strong className="nums">{number}</strong></p>
    <form className="stack" onSubmit={(e) => { e.preventDefault(); setSame(orderNo(String(new FormData(e.currentTarget).get("parcel"))) === number); }}>
      <div className="field"><label htmlFor="parcel-no">Number on the parcel</label><input id="parcel-no" name="parcel" placeholder="RY-7K3M9QXT" autoCapitalize="characters" autoComplete="off" maxLength={20} required onChange={() => setSame(undefined)} /></div>
      <div aria-live="polite">{same !== undefined && <p className={`msg ${same ? "" : "bad"}`}>{same ? "The numbers match. This is your parcel." : "The numbers do not match. Check what you typed. If it is still different, this may not be your parcel, so do not open it and contact us."}</p>}</div>
      <div><button className="btn line">Check number</button></div></form></section>;
}
/** For the staff: the paper that goes on the parcel. Printing shows only this label. */
export const ParcelLabel = ({ number, shop, from, name, phone, address, pay }: { number: string; shop: string; from: string; name: string; phone: string; address: string; pay: string }) => (
  <section className="stack"><h2>Parcel label</h2><p className="muted">Print it and put it on the parcel. The customer compares the number with their order.</p>
    <div className="parcel"><p><strong>{shop}</strong>{from && <><br />{from}</>}</p><p className="no">{number}</p><p>Deliver to<br /><strong>{name}</strong><br />{phone}<br />{address}</p><p><strong>{pay}</strong></p></div>
    <div><button type="button" className="btn line" onClick={() => print()}><Icon name="box" size={18} />Print label</button></div></section>
);
