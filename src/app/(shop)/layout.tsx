import { cookies } from "next/headers";
import Link from "next/link";
import { LiveRefresh, NavLinks, ThemeSwitch } from "@/components/client";
import { Counting } from "@/components/counting";
import { Icon } from "@/components/icons";
import { Intro } from "@/components/intro";
import { Liquid } from "@/components/liquid";
import { Logo } from "@/components/logo";
import { PageFade } from "@/components/motion";
import { SearchBox } from "@/components/search";
import { canUse, getUser, homeFor } from "@/lib/auth";
import { shopColours } from "@/lib/catalog";
import { collections } from "@/lib/collections";
import { groupOf, groups, type Group } from "@/lib/colours";
import { whatsapp } from "@/lib/format";
import { cartOwner } from "@/lib/cart-owner";
import { cartCount } from "@/lib/mine";
import { policyLinks } from "@/lib/policies";
import { getSettings } from "@/lib/settings";

const foot = [{ href: "/shop", label: "Shop", icon: "shirt" }, { href: "/sale", label: "Sale", icon: "sale" }, { href: "/account/orders", label: "Your orders", icon: "box" }] as const;
export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [user, s, jar, sold] = await Promise.all([getUser(), getSettings(), cookies(), shopColours()]), dyes = new Set(sold.map((c) => groupOf(c.hex)));
  const owner = await cartOwner(user), inCart = owner ? await cartCount(owner) : 0;
  const theme = jar.get("theme")?.value ?? "system", mine = user ? homeFor(user.role) : "/login", chat = s.whatsapp && whatsapp(s.whatsapp);
  return <div style={{ display: "contents" }}>
    {!jar.has("intro") && <Intro />}
    <a className="skip" href="#main">Skip to content</a>
    {s.announcement && <p className="announce">{s.announcement}</p>}
    <header className="top"><div className="bar lens">
      <Link href="/" aria-label="Royale home"><Logo height={17} /></Link>
      <Liquid className="nav" label="Main"><NavLinks links={[{ href: "/shop", label: "Shop" }, { href: "/unstitched-suits", label: "Unstitched suits" }, { href: "/sale", label: "Sale" }]} /></Liquid>
      <SearchBox colours={(Object.keys(groups) as Group[]).filter((g) => dyes.has(g)).map((name) => ({ name, hex: groups[name] }))} />
      <div className="tools">
        <ThemeSwitch value={theme} />
        <Link className="icon" href="/account/likes" aria-label="Your likes"><Icon name="heart" /></Link>
        <Link className="icon" href="/cart" aria-label={`Cart, ${inCart} items`}><Icon name="cart" />{inCart > 0 && <span className="count" key={inCart}>{inCart}</span>}</Link>
        {user ? <Link className="icon" href={mine} aria-label={canUse(user.role, "staff") ? "Your panel" : "Your account"}><Icon name="person" /></Link> : <Link className="btn sm keep" href="/login">Log in</Link>}
      </div>
    </div></header>
    <main id="main"><PageFade>{children}</PageFade></main>
    <footer className="foot"><div className="wrap">
      <div className="stack" style={{ gap: ".75rem" }}><Logo height={18} /><p className="small muted">{[s.businessAddress, "Sargodha, Punjab, Pakistan", s.contactPhone, s.contactEmail].filter(Boolean).join(", ")}</p><p className="small muted">Cash on delivery. In Sargodha {s.localDeliveryTime}, elsewhere {s.deliveryTime}.</p>
        <ul className="row small policies">{[...collections.map((c) => [`/${c.slug}`, c.label]), ["/sargodha-store", "Royale in Sargodha"]].map(([href, label]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul>
        <ul className="row small policies">{[["/track", "Track your order"], ...policyLinks.map(([slug, label]) => [`/policies/${slug}`, label])].map(([href, label]) => <li key={href}><Link href={href}>{label}</Link></li>)}</ul></div>
      <nav aria-label="Footer">{foot.map((l) => <Link key={l.href} href={l.href}><span className="glass"><Icon name={l.icon} size={22} /></span>{l.label}</Link>)}
        {s.instagram && <a href={`https://www.instagram.com/${s.instagram}`} target="_blank" rel="noopener noreferrer"><span className="glass"><Icon name="instagram" size={22} /></span>Instagram</a>}
        {chat && <a href={chat} target="_blank" rel="noopener noreferrer"><span className="glass"><Icon name="whatsapp" size={22} /></span>WhatsApp</a>}</nav>
      <a className="owner glass" href="https://github.com/ahmad-ibrahim-aheer" target="_blank" rel="noopener noreferrer"><Icon name="work" size={22} /><span><strong>Ahmad Ibrahim</strong><br /><span className="small muted">Owner, see GitHub</span></span><Icon name="go" size={18} /></a>
      <ThemeSwitch value={theme} />
    </div></footer>
    {chat && <a className="chat" href={chat} target="_blank" rel="noopener noreferrer" aria-label="Chat with us on WhatsApp"><Icon name="whatsapp" size={46} /></a>}
    <Liquid className="dock lens" label="Phone menu"><NavLinks exact="/" links={[{ href: "/", label: "Home", icon: "home" }, { href: "/shop", label: "Shop", icon: "shirt" }, { href: "/account/likes", label: "Likes", icon: "heart" }, { href: "/cart", label: "Cart", icon: "cart", count: inCart }, { href: mine, label: user ? "Account" : "Log in", icon: "person" }]} /></Liquid>
    <LiveRefresh />{(s.gaId || s.pixelId) && <Counting ga={s.gaId} pixel={s.pixelId} />}
  </div>;
}
