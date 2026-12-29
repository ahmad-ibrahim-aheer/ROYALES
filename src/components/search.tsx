"use client";
import Form from "next/form";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

/** The search in the header. Touching it opens a panel where a colour can be typed or picked. */
export function SearchBox({ colours }: { colours: { name: string; hex: string }[] }) {
  const [open, setOpen] = useState(false), form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!form.current?.contains(e.target as Node)) setOpen(false); }, key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open]);
  const close = () => { setOpen(false); (document.activeElement as HTMLElement | null)?.blur(); };
  return <Form ref={form} className="search" action="/shop" role="search" prefetch={false} onSubmit={close} onFocus={() => setOpen(true)} onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <input type="search" name="q" placeholder="Search" aria-label="Search items" maxLength={80} />
    {open && colours.length > 0 && <div className="find stack">
      <div className="field"><label htmlFor="find-colour">Colour</label><input id="find-colour" name="colour" placeholder="Navy, maroon, olive" autoComplete="off" maxLength={30} /></div>
      <div className="dyes">{colours.map((c) => <Link key={c.name} href={`/shop?colour=${c.name.toLowerCase()}`} prefetch={false} aria-label={c.name} title={c.name} onClick={close}><span style={{ background: c.hex }} /></Link>)}</div>
      <button className="btn sm">Show items</button></div>}
  </Form>;
}
