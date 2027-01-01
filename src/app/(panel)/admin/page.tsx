import { Liquid } from "@/components/liquid";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Plot } from "@/components/plot";
import { Roll } from "@/components/roll";
import { Bars, Heat } from "@/components/ui";
import { getAnalytics, getShopState } from "@/lib/analytics";
import { pageUser } from "@/lib/auth";
import { ago, cities, num, plural, rs } from "@/lib/format";
import { getSettings } from "@/lib/settings";
const ranges = [[1, "Day", "day"], [7, "Week", "7 days"], [30, "Month", "30 days"], [365, "Year", "year"]] as const;
/** How much a number moved against the time before it. */
const Move = ({ now, was }: { now: number; was: number }) => { if (!was) return now ? <span className="status good">New</span> : null; const p = Math.round(((now - was) / was) * 100); return <span className={`status ${p < 0 ? "bad" : "good"}`}>{p > 0 ? "+" : ""}{p}%</span>; };
export default async function Dashboard({ searchParams }: { searchParams: Promise<{ days?: string; city?: string }> }) {
  const me = await pageUser("admin");
  const q = await searchParams, [days, , span] = ranges.find(([d]) => d === Number(q.days)) ?? ranges[1];
  const city = (cities as readonly string[]).includes(q.city ?? "") ? q.city : undefined;
  const a = await getAnalytics(days, city), t = a.totals, b = a.before, state = await getShopState(), n = state.counts, s = await getSettings();
  const url = (d: number, c?: string) => `/admin?days=${d}${c ? `&city=${encodeURIComponent(c)}` : ""}`;
  const liked = a.items.filter((i) => i.likes > 0), rate = (x: Record<string, number>) => (x.views ? Math.min(100, Math.round((x.orders / x.views) * 100)) : 0);
  const tips = [
    n.waiting > 0 && { title: `${plural(n.waiting, "order")} waiting`, text: "Confirm new orders so customers know you have seen them.", href: "/admin/orders?show=pending", go: "See orders" },
    state.low && { title: `${state.low.name} is running out`, text: `Only ${state.low.stock} left. Add stock before it sells out.`, href: `/admin/products/${state.low.id}`, go: "Add stock" },
    !n.sales && { title: "No sale is running", text: "A short sale on one category can bring people back.", href: "/admin/sales", go: "Start a sale" },
  ].filter((x) => !!x).slice(0, 2);
  return <div className="stack-lg" style={{ gap: "1.5rem" }}>
    <div className="row between"><h1>Hello, {me.name.split(" ")[0]}!</h1><div className="row"><Link className="btn line" href="/admin/products?add=1"><Icon name="plus" size={18} /> Add product</Link><Link className="btn" href="/"><Icon name="globe" size={18} /> Open shop</Link></div></div>
    {s.payJazzcash && !s.jazzcashNumber && <p className="note"><Icon name="bell" /> Add your JazzCash number so customers can pay you by transfer.<Link className="btn line sm" href="/admin/settings">Add number</Link></p>}
    <div className="dash"><div className="stagger">
      <section><div className="sec"><h2>Overview{city && ` in ${city}`}</h2><Liquid className="seg" label="Dates">{ranges.map(([d, l]) => <Link key={d} href={url(d, city)} scroll={false} aria-current={d === days ? "true" : undefined}>{l}</Link>)}</Liquid></div>
        <dl className="four">{([["Item views", num(t.views), t.views, b.views], ["Likes", num(t.likes), t.likes, b.likes], ["Orders", num(t.orders), t.orders, b.orders], ["Views that become orders", `${rate(t)}%`, rate(t), rate(b)]] as const).map(([l, v, now, was]) => <div key={l}><dt>{l}</dt><dd className="v"><Roll text={v} /><Move now={now} was={was} /></dd><dd className="muted">{l.startsWith("Views") ? `${was}%` : num(was)} in the {span} before</dd></div>)}</dl></section>
      <section><div className="sec"><h2>Order value</h2><form className="row" action="/admin"><input type="hidden" name="days" value={days} /><select key={city ?? ""} name="city" defaultValue={city ?? ""} aria-label="Area" className="theme"><option value="">All areas</option>{cities.map((c) => <option key={c}>{c}</option>)}</select><button className="btn line sm">Show</button></form></div>
        <div className="box"><p>Total{city && ` in ${city}`}</p><p style={{ fontSize: "1.9rem", letterSpacing: "-.035em", lineHeight: 1.25 }}><Roll text={rs(t.value)} /></p><p className="small muted">{plural(t.new_customers, "new customer")}, {plural(t.shares, "share")}</p>
          <Plot key={url(days, city)} label="Order value over time" rows={a.daily.map((d) => ({ label: d.day, value: d.value, text: rs(d.value) }))} /></div></section></div>
      <div className="stagger">
      {tips.length > 0 && <section><div className="sec"><h2>To do</h2></div>{tips.map((x) => <div className="box tip-row" key={x.title}><Icon name="bell" /><div className="stack" style={{ gap: ".4rem" }}><h3>{x.title}</h3><p className="small muted">{x.text}</p><p><Link className="btn line sm" href={x.href}>{x.go}</Link></p></div></div>)}</section>}
      <section><div className="sec"><h2>Products</h2><Link href="/admin/products">See all</Link></div><div className="box kv">{[["In the shop", n.active], ["Hidden", n.hidden], ["Sold out", n.sold_out]].map(([l, v]) => <p key={l}>{l}<b className="nums">{v}</b></p>)}</div></section>
      <section><div className="sec"><h2>Latest activity</h2></div><div className="box">{state.feed.length ? <ul className="feed">{state.feed.map((f, i) => <li key={i}><span className="avatar" aria-hidden="true">{f.who[0]}</span><div><strong>{f.who}</strong> {f.kind === "like" ? "liked" : "ordered"} {f.what}<br /><span className="small muted">{ago(f.at)}</span></div></li>)}</ul> : <p className="muted small">Likes and orders will show here.</p>}</div></section></div></div>
    <div className="duo">
      <section className="box stack"><h2>Most liked items{city && ` in ${city}`}</h2><Bars unit="like" rows={liked.slice(0, 8).map((i) => ({ label: i.name, value: i.likes, href: `/admin/products/${i.id}` }))} /></section>
      <section className="box stack"><h2>Likes by area</h2><Bars unit="like" rows={a.areas.slice(0, 8).map((c) => ({ label: c.name, value: c.likes, href: url(days, c.name) }))} /></section>
    </div>
    <section className="box stack"><div><h2>Which item is liked in which area</h2><p className="muted small">Number of likes. A stronger gold means more likes.</p></div>
      {a.areas.length ? <><Heat rows={liked.slice(0, 10)} cols={a.areas.slice(0, 8).map((c) => c.name)} get={a.likesIn} />
        <div className="scroll"><table><thead><tr><th>Area</th><th>Favourite item</th><th className="r">Likes for it</th><th className="r">All likes</th></tr></thead><tbody>{a.areas.map((c) => <tr key={c.name}><td>{c.name}</td><td>{c.top}</td><td className="r">{c.topLikes}</td><td className="r">{c.likes}</td></tr>)}</tbody></table></div></> : <p className="muted">No likes in these dates.</p>}</section>
    <section className="box stack"><h2>All items{city && ` in ${city}`}</h2><div className="scroll"><table><thead><tr><th>Item</th><th className="r">Views</th><th className="r">Likes</th><th className="r">In carts</th><th className="r">Shares</th><th className="r">Sold</th></tr></thead><tbody>{a.items.map((i) => <tr key={i.id}><td><Link href={`/admin/products/${i.id}`}>{i.name}</Link></td>{[i.views, i.likes, i.carts, i.shares, i.sold].map((v, k) => <td key={k} className="r">{num(v)}</td>)}</tr>)}</tbody></table></div></section>
    <section className="box stack"><h2>How items are shared</h2>{a.channels.length ? <table><thead><tr><th>Shared on</th><th className="r">Shares</th><th className="r">Visits from links</th></tr></thead><tbody>{a.channels.map((c) => <tr key={c.name}><td>{c.name}</td><td className="r">{c.count}</td><td className="r">{c.visits}</td></tr>)}</tbody></table> : <p className="muted">No shares in these dates.</p>}</section>
  </div>;
}
