import Link from "next/link";
import { Facts } from "@/components/facts";
import { Icon } from "@/components/icons";
import { tailorsOf } from "@/lib/choice";
import { collections } from "@/lib/collections";
import { rs, whatsapp } from "@/lib/format";
import { inAdvance } from "@/lib/pay";
import { shopData, trail } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
export async function generateMetadata() { const s = await getSettings(); return { title: "Men's unstitched suits in Sargodha", description: `Order unstitched suits and shalwar qameez cloth from Royale in Sargodha, Punjab. ${s.payCod && "Cash on delivery. "}Delivery in the city ${s.localDeliveryTime}.`, alternates: { canonical: "/sargodha-store" } }; }
export default async function Sargodha() {
  const s = await getSettings(), chat = s.whatsapp && whatsapp(s.whatsapp, "Hello Royale, I am from Sargodha and would like to order.");
  return <div className="wrap page stack-lg"><Facts data={[{ "@context": "https://schema.org", ...shopData(s) }, trail(["Home", "/"], ["Sargodha", "/sargodha-store"])]} />
    <div className="stack" style={{ gap: ".4rem" }}><h1>Men’s unstitched suits in Sargodha</h1><p className="muted">Royale, also called The Royale, sells unstitched clothes and shalwar qameez cloth for men. We are in Sargodha and take orders online and on WhatsApp.</p></div>
    <div className="duo about">
      <section className="stack"><h2>Where we are</h2><address style={{ fontStyle: "normal" }}>{s.businessName}<br />{s.businessAddress && <>{s.businessAddress}<br /></>}Sargodha, Punjab, Pakistan</address>{chat && <p><a className="btn" href={chat} target="_blank" rel="noopener noreferrer"><Icon name="whatsapp" size={20} />Order on WhatsApp</a></p>}</section>
      <section className="stack"><h2>Delivery</h2><p>In Sargodha your order arrives {s.localDeliveryTime} after you confirm it, and in the rest of Pakistan {s.deliveryTime}. {tailorsOf(s).length ? "Stitched clothes and pre-orders" : "Pre-orders"} take longer.</p><p>Delivery costs {rs(Number(s.shipping))}{Number(s.freeShippingOver) > 0 && `, and is free from ${rs(Number(s.freeShippingOver))}`}. See the <Link href="/policies/shipping">shipping policy</Link>.</p></section>
      <section className="stack"><h2>{s.payCod ? "Cash on delivery" : "Payment"}</h2><p>{s.payCod && "Pay when your suit arrives, in Sargodha and everywhere else in Pakistan. "}We confirm each order with you first.{inAdvance(s) && ` You ${s.payCod ? "can also pay" : "pay"} in advance with ${inAdvance(s)}.`}</p></section>
      <section className="stack"><h2>Colour guarantee</h2><p>If the cloth we send is not the colour you ordered, we exchange it or give your money back, and we pay for the delivery. See <Link href="/policies/returns">returns and exchange</Link>.</p></section>
    </div>
    <section className="stack"><h2>Shop by cloth</h2><ul className="row">{collections.map((c) => <li key={c.slug}><Link className="btn line" href={`/${c.slug}`}>{c.label}</Link></li>)}</ul></section>
  </div>;
}
