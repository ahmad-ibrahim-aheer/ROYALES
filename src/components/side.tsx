"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NavLinks, type NavLink } from "./client";
import { Icon } from "./icons";
import { Liquid } from "./liquid";
/** Glass side menu of the panels. It can be made narrow on a computer and opens as a list on a phone. */
export function Side({ title, links, group, more, exact, slim: slimFirst, logo, search, me }: { title: string; links: NavLink[]; group?: { label: string; links: NavLink[] }; more?: NavLink[]; exact: string; slim: boolean; logo: React.ReactNode; search?: boolean; me: React.ReactNode }) {
  const path = usePathname(), [open, setOpen] = useState(""), [slim, setSlim] = useState(slimFirst), find = useRef<HTMLInputElement>(null);
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && find.current) { e.preventDefault(); find.current.focus(); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  return <div className="side glass" data-open={open === path || undefined} data-slim={slim || undefined}>
    <div className="side-h">{logo}
      <button type="button" className="icon slim" aria-label={slim ? "Make the menu wide" : "Make the menu narrow"} onClick={() => { document.cookie = `slim=${slim ? 0 : 1}; path=/; max-age=31536000; samesite=lax`; setSlim(!slim); }}><span style={{ rotate: slim ? "180deg" : undefined, transition: "rotate .4s" }}><Icon name="slim" /></span></button>
      <button type="button" className="icon menu" aria-label={open === path ? "Close menu" : "Open menu"} aria-expanded={open === path} onClick={() => setOpen(open === path ? "" : path)}><Icon name={open === path ? "x" : "menu"} /></button></div>
    <div className="side-body">
      {search && <form className="find" action="/admin/products" role="search"><Icon name="search" /><input ref={find} type="search" name="q" placeholder="Find product" aria-label="Find product" maxLength={80} /><kbd aria-hidden="true">Ctrl K</kbd></form>}
      <Liquid label={title} slide={false}><NavLinks links={links} exact={exact} />
        {group && <details open><summary><Icon name="grid" /><span className="t">{group.label}</span><Icon name="down" size={17} /></summary><div className="side-g"><NavLinks links={group.links} /></div></details>}
        {more && <NavLinks links={more} />}</Liquid>
      <div className="me">{me}</div>
    </div></div>;
}
export const SettingsLink = ({ href }: { href: string }) => <Link href={href}><Icon name="gear" /><span className="t">Settings</span></Link>;
