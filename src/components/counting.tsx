"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import type { Hit } from "@/lib/errors";

/* Google Analytics and Meta Pixel. Both stay off until their ID is in the settings, and for visitors whose browser asks not to be tracked. */
type Call = ((...a: unknown[]) => void) & { queue?: unknown[]; callMethod?: Call; loaded?: boolean; version?: string; push?: Call; disablePushState?: boolean };
type Tools = { gtag?: Call; dataLayer?: unknown[]; fbq?: Call; _fbq?: Call };
const names = { view_item: "ViewContent", add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout", purchase: "Purchase" };
const tools = () => window as unknown as Tools;
const waiting: (() => void)[] = []; let ready = false;
const soon = (f: () => void) => { if (ready) f(); else waiting.push(f); };
// Addresses can hold an order number, so only the path is sent
const here = (path = location.pathname) => ({ page_location: location.origin + (path.startsWith("/account") ? "/account" : path) });

export const count = (h: Hit) => soon(() => {
  const { gtag, fbq } = tools();
  gtag?.("event", h.event, { ...here(), currency: "PKR", value: h.value, transaction_id: h.order, items: h.items.map((i) => ({ item_id: String(i.id), item_name: i.name, quantity: i.qty })) });
  fbq?.("track", names[h.event], { currency: "PKR", value: h.value, content_type: "product", content_ids: h.items.map((i) => String(i.id)) }, h.order ? { eventID: h.order } : {});
});
/** Counts something once when a page shows it. An order is counted once on this device, also after a reload. */
export function Count({ hit }: { hit: Hit }) {
  const text = JSON.stringify(hit);
  useEffect(() => {
    const h = JSON.parse(text) as Hit;
    if (h.order) try { const key = `counted-${h.order}`; if (localStorage.getItem(key)) return; localStorage.setItem(key, "1"); } catch { /* storage is off */ }
    count(h);
  }, [text]);
  return null;
}
function start(ga: string, pixel: string) {
  const w = tools(), load = (src: string) => { const s = document.createElement("script"); s.async = true; s.src = src; document.head.append(s); };
  if (ga) {
    w.dataLayer = [];
    w.gtag = function () { w.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
    w.gtag("js", new Date()); w.gtag("config", ga, { ...here(), send_page_view: false }); load(`https://www.googletagmanager.com/gtag/js?id=${ga}`);
  }
  if (pixel) {
    const q: Call = (...a) => { if (q.callMethod) q.callMethod(...a); else q.queue!.push(a); };
    Object.assign(q, { queue: [], loaded: true, version: "2.0", push: q, disablePushState: true }); w.fbq = w._fbq = q;
    q("set", "autoConfig", false, pixel); q("init", pixel); load("https://connect.facebook.net/en_US/fbevents.js");
  }
  ready = true; waiting.splice(0).forEach((f) => f());
}
/** Loads the counters after the page is ready, so they never slow it down, and counts each shop page. */
export function Counting({ ga, pixel }: { ga: string; pixel: string }) {
  const path = usePathname();
  useEffect(() => {
    const n = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (ready || n.doNotTrack === "1" || n.globalPrivacyControl) return;
    let timer: ReturnType<typeof setTimeout>; const later = () => { timer = setTimeout(() => { if (!ready) start(ga, pixel); }, 2500); };
    if (document.readyState === "complete") later(); else addEventListener("load", later, { once: true });
    return () => { clearTimeout(timer); removeEventListener("load", later); };
  }, [ga, pixel]);
  useEffect(() => { if (!/^\/(account|track)/.test(path)) soon(() => { const { gtag, fbq } = tools(); gtag?.("event", "page_view", { ...here(path), page_title: document.title }); fbq?.("track", "PageView"); }); }, [path]);
  return null;
}
