import Link from "next/link";
import { redirect } from "next/navigation";
import { checkOut } from "@/app/actions/shop";
import { ActionForm } from "@/components/client";
import { Count } from "@/components/counting";
import { PayWays, SumLine } from "@/components/orders";
import { CityField, Field } from "@/components/ui";
import { pageUser } from "@/lib/auth";
import { choiceText } from "@/lib/choice";
import { rs } from "@/lib/format";
import { getCart } from "@/lib/mine";
import { getSettings, shippingFor } from "@/lib/settings";
export const metadata = { title: "Check out", robots: { index: false } };
export default async function Checkout() {
  const user = await pageUser("customer", "/checkout");
  const [cart, s] = await Promise.all([getCart({ userId: user.id }), getSettings()]);
  if (!cart.ready) redirect("/cart");
  const ship = shippingFor(cart.subtotal, s), total = cart.subtotal + ship;
  return <div className="wrap page stack-lg"><Count hit={{ event: "begin_checkout", value: total, items: cart.items.map((i) => ({ id: i.id, name: i.name, qty: i.qty })) }} /><h1>Check out</h1><div className="cols">
    <ActionForm action={checkOut} submit={`Place order for ${rs(total)}`}>
      <input type="hidden" name="expectedTotal" value={total} />
      <h2>Delivery</h2>
      <div className="two"><Field label="Name" name="name" defaultValue={user.name} autoComplete="name" required /><Field label="Mobile number" name="phone" type="tel" defaultValue={user.phone} autoComplete="tel" required /></div>
      <Field label="Email" name="email" type="email" defaultValue={user.email} hint="We send the confirmation of your order here." autoComplete="email" required /><CityField value={user.city} /><Field label="Full address" name="address" defaultValue={user.address} hint="House, street and area." autoComplete="street-address" required minLength={10} />
      <Field label="Note for the rider (optional)" name="note" maxLength={300} />
      <h2>Payment</h2>
      <PayWays bank={!!s.bankAccount} />
      <p className="small muted">We contact you on WhatsApp or by phone to confirm the order before we send it. By ordering you agree to our <Link href="/policies/terms">terms</Link>, <Link href="/policies/returns">returns</Link> and <Link href="/policies/privacy">privacy policy</Link>.</p>
    </ActionForm>
    <aside className="box sum nums" aria-label="Order summary"><h2>Order summary</h2>{cart.items.map((i) => <SumLine key={i.line} name={i.name} qty={i.qty} price={i.final} stitching={i.stitching} choice={choiceText(i)} preorder={i.stock < i.wanted} />)}<div><span>Delivery</span><span>{ship ? rs(ship) : "Free"}</span></div><div className="total"><span>Total</span><span>{rs(total)}</span></div></aside>
  </div></div>;
}
