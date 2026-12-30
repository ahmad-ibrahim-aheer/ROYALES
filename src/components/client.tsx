"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useFormStatus } from "react-dom";
import { startTransition, useActionState, useEffect, useId, useOptimistic, useRef, useState } from "react";
import { handleCustomer } from "@/app/actions/orders";
import { beginGateway, recordShare, toggleLike } from "@/app/actions/shop";
import type { State } from "@/lib/errors";
import { count } from "./counting";
import { Heart, Icon, type IconName } from "./icons";
import { Liquid } from "./liquid";

type Action = (prev: State, fd: FormData) => Promise<State>;

/** A form that shows its result, keeps typed values after an error, and blocks double sends. `extra` is a second button, which sends extra=yes. */
export function ActionForm({ action, children, submit, extra, className = "form", kind = "btn", confirm, clear, codeField, first }: {
  action: Action; children?: React.ReactNode; submit?: string; extra?: string; className?: string; kind?: string; confirm?: string; clear?: boolean; codeField?: boolean; first?: string;
}) {
  const [state, run, busy] = useActionState(action, first ? { ok: first } : null);
  const form = useRef<HTMLFormElement>(null);
  const send = submit && <button className={kind} disabled={busy}>{busy ? <><span className="spin" /> Please wait…</> : submit}</button>;
  useEffect(() => { if (state?.hit) count(state.hit); }, [state]);
  useEffect(() => { if (clear && state?.ok) form.current?.reset(); }, [state, clear]);
  return (
    <form ref={form} className={className} action={run} onSubmit={(e) => {
      e.preventDefault();
      if (busy || (confirm && !window.confirm(confirm))) return;
      const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
      startTransition(() => run(fd));
    }}>
      {children}
      {codeField && state?.needCode && (
        <div className="field"><label htmlFor="code">Code from your authenticator app</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus required /></div>
      )}
      {(state?.error || state?.ok) && <p className={`msg ${state.error ? "bad" : ""}`} role={state.error ? "alert" : "status"}>{state.error ?? state.ok}{state.link && <><br /><strong>{state.link}</strong></>}</p>}
      {extra ? <div className="row">{send}<button className="btn line" name="extra" value="yes" disabled={busy}>{extra}</button></div> : send}
    </form>
  );
}

/** Password box with a button to show what was typed. */
export function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return <div className="secret"><input {...props} type={show ? "text" : "password"} /><button type="button" className="icon" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)}><Icon name={show ? "hide" : "eye"} /></button></div>;
}
/** Log out button that shows it is working. */
export function LogOutButton({ className, children }: { className?: string; children?: React.ReactNode }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending}>{pending ? <span className="spin" /> : children}<span className="t">{pending ? "Logging out…" : "Log out"}</span></button>;
}

/** Keeps what was first shown, so a background refresh cannot swap a QR code while someone scans it. */
export function Keep({ children }: { children: React.ReactNode }) {
  const [first] = useState(children);
  return first;
}

/** Sends its form as soon as the choice changes. */
export function AutoSelect({ name, value, options, label }: { name: string; value: string | number; options: (string | number)[]; label: string }) {
  return <select className="theme" name={name} defaultValue={value} key={value} aria-label={label} onChange={(e) => e.currentTarget.form?.requestSubmit()}>{options.map((o) => <option key={o}>{o}</option>)}</select>;
}

export function LikeButton({ id, liked, count, big }: { id: number; liked: boolean; count: number; big?: boolean }) {
  const router = useRouter();
  const path = usePathname();
  const [beat, setBeat] = useState(0);
  const [now, flip] = useOptimistic({ liked, count }, (s) => ({ liked: !s.liked, count: s.count + (s.liked ? -1 : 1) }));
  return (
    <button type="button" className={`like ${big ? "big" : ""}`} aria-pressed={now.liked} aria-label={`${now.liked ? "Remove like" : "Like"}, ${now.count} likes`}
      onClick={() => { setBeat(now.liked ? 0 : beat + 1); startTransition(async () => {
        flip(null);
        const r = await toggleLike(id);
        if ("login" in r) router.push(`/login?next=${encodeURIComponent(path)}`);
      }); }}>
      <span className="beat" key={beat} data-on={beat > 0 && now.liked ? "" : undefined}><Heart />{beat > 0 && now.liked && [0, 1, 2, 3, 4, 5].map((i) => <b key={i} style={{ "--i": i } as React.CSSProperties} />)}</span> <span className="roll-one" key={`n${now.count}`}>{big ? `${now.count} ${now.count === 1 ? "like" : "likes"}` : now.count}</span>
    </button>
  );
}

export function ShareRow({ productId, name, url, codes }: { productId: number; name: string; url: string; codes: [string, string, string] }) {
  const [copied, setCopied] = useState(false);
  const link = (i: number) => `${url}?s=${codes[i]}`;
  const log = (i: number, channel: string) => void recordShare({ code: codes[i], productId, channel });
  return (
    <div className="share row">
      <span className="label">Share</span>
      <a className="btn line sm" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`${name} ${link(0)}`)}`} onClick={() => log(0, "WhatsApp")}>WhatsApp</a>
      <a className="btn line sm" target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link(1))}`} onClick={() => log(1, "Facebook")}>Facebook</a>
      <button type="button" className="btn line sm" onClick={async () => {
        log(2, "Copied link");
        try { await navigator.clipboard.writeText(link(2)); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.prompt("Copy this link", link(2)); }
      }}>{copied ? "Link copied" : "Copy link"}</button>
    </div>
  );
}

export function TrackView({ productId, share }: { productId: number; share?: string }) {
  useEffect(() => {
    void fetch("/api/view", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, share }), keepalive: true });
  }, [productId, share]);
  return null;
}

/** Notices changes made in the admin or staff panel and refreshes this page, without losing typed text. */
export function LiveRefresh() {
  const router = useRouter();
  const seen = useRef<string>(undefined);
  useEffect(() => {
    const check = async () => {
      if (document.hidden) return;
      try {
        const v = await (await fetch("/api/version")).text();
        if (seen.current !== undefined && v !== seen.current) router.refresh();
        seen.current = v;
      } catch { /* offline: try again later */ }
    };
    void check();
    const timer = setInterval(check, 15_000);
    document.addEventListener("visibilitychange", check);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", check); };
  }, [router]);
  return null;
}

const themes = [["system", "Auto", "auto"], ["light", "Light", "sun"], ["dark", "Dark", "moon"]] as const;
/** A phone can bring its address bar back when the colours change. The page gets shorter and the bottom menu would cover the switch, so the page moves along. */
function keepInPlace(el: Element) {
  const gap = () => innerHeight - el.getBoundingClientRect().top, was = gap(), end = performance.now() + 1500; let stop = false;
  addEventListener("touchmove", () => { stop = true; }, { once: true, passive: true });
  const stay = () => { if (stop) return; const moved = was - gap(); if (Math.abs(moved) > 1) scrollBy(0, moved); if (performance.now() < end) requestAnimationFrame(stay); };
  requestAnimationFrame(stay);
}
/** Glass switch for the theme. The new colours open as a circle from the place you touched. */
export function ThemeSwitch({ value }: { value: string }) {
  const box = useRef<HTMLFieldSetElement>(null), name = useId();
  const use = (v: string, from?: Element) => {
    document.cookie = `theme=${v}; path=/; max-age=31536000; samesite=lax`;
    const root = document.documentElement, paint = () => { if (v === "system") delete root.dataset.theme; else root.dataset.theme = v; };
    if (from?.closest(".foot")) keepInPlace(from);
    if (!from || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return paint();
    const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.dataset.reveal = "";
    const t = document.startViewTransition(paint);
    t.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 750, easing: "cubic-bezier(.4, 0, .1, 1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
    t.finished.finally(() => { delete root.dataset.reveal; });
  };
  // A choice made before the page was ready would otherwise be lost
  useEffect(() => { const v = box.current!.querySelector<HTMLInputElement>(":checked")?.value; if (v && v !== value) use(v); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <fieldset ref={box} className="theme"><legend className="sr">Theme</legend>
      <Liquid as="div" className="theme-in">{themes.map(([v, label, icon]) => (
        <label key={v} title={label}><input type="radio" name={name} value={v} defaultChecked={v === value} onChange={(e) => use(v, e.target)} /><Icon name={icon} size={18} /><span className="t">{label}</span></label>
      ))}</Liquid>
    </fieldset>
  );
}

/** Opens WhatsApp, and marks the customer as handled by this person unless somebody already does that. */
export const ContactLink = ({ customer, href, children }: { customer: string; href: string; children: React.ReactNode }) => <a className="btn line" href={href} target="_blank" rel="noopener noreferrer" onClick={() => { const fd = new FormData(); fd.set("id", customer); fd.set("quiet", "on"); startTransition(async () => { await handleCustomer(null, fd); }); }}>{children}</a>;

export type NavLink = { href: string; label: string; count?: number; icon?: IconName };
export function NavLinks({ links, exact }: { links: NavLink[]; exact?: string }) {
  const path = usePathname();
  return links.map((l) => (
    <Link key={l.href} href={l.href} aria-current={(l.href === exact ? path === l.href : path.startsWith(l.href)) ? "page" : undefined}>
      {l.icon && <Icon name={l.icon} />}<span className="t">{l.label}</span>{l.count ? <span className="count">{l.count}</span> : null}
    </Link>
  ));
}

export function PayOnline({ order }: { order: string }) {
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");
  // Going back from JazzCash can bring this page back exactly as it was left
  useEffect(() => { const back = (e: PageTransitionEvent) => { if (e.persisted) setState("idle"); }; addEventListener("pageshow", back); return () => removeEventListener("pageshow", back); }, []);
  return (
    <div className="stack">
      <button className="btn" disabled={state === "busy"} onClick={async () => {
        setState("busy");
        const pay = await beginGateway(order).catch(() => null);
        if (!pay) return setState("error");
        const form = document.createElement("form");
        form.method = "POST"; form.action = pay.url;
        for (const [name, value] of Object.entries(pay.fields)) {
          const i = document.createElement("input");
          i.type = "hidden"; i.name = name; i.value = value; form.append(i);
        }
        document.body.append(form); form.submit();
      }}>{state === "busy" ? "Opening JazzCash…" : "Pay with JazzCash"}</button>
      {state === "error" && <p className="msg bad" role="alert">JazzCash did not open. Reload the page and try again.</p>}
    </div>
  );
}
