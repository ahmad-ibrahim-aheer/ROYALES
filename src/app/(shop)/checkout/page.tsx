import { redirect } from "next/navigation";
import { checkOut } from "@/app/actions/shop";
import { ActionForm } from "@/components/client";
import { SumLine } from "@/components/orders";
import { CityField, Field } from "@/components/ui";
import { pageUser } from "@/lib/auth";
import { choiceText } from "@/lib/choice";
import { rs } from "@/lib/format";
import { gatewayConfig } from "@/lib/jazzcash";
import { getCart } from "@/lib/mine";
import { getSettings, shippingFor } from "@/lib/settings";
export const metadata = { title: "Check out" };
export default async function Checkout() {
  const user = await pageUser("customer", "/checkout");
  const [cart, s] = await Promise.all([getCart(user.id), getSettings()]);
  if (!cart.ready) redirect("/cart");
  const ship = shippingFor(cart.subtotal, s), total = cart.subtotal + ship;
  const ways = [
    { id: "cod", name: "Cash on delivery", text: "Pay the rider when your order arrives." },
    { id: "jazzcash_transfer", name: "JazzCash transfer", text: "Send the money from your JazzCash app, then give us the transaction ID." },
    ...(gatewayConfig() ? [{ id: "jazzcash_gateway", name: "JazzCash online", text: "Pay on the JazzCash page with your wallet or card." }] : []),
  ];
  return <div className="wrap page stack-lg"><h1>Check out</h1><div className="cols">
    <ActionForm action={checkOut} submit={`Place order for ${rs(total)}`}>
      <input type="hidden" name="expectedTotal" value={total} />
      <h2>Delivery</h2>
      <div className="two"><Field label="Name" name="name" defaultValue={user.name} autoComplete="name" required /><Field label="Mobile number" name="phone" type="tel" defaultValue={user.phone} autoComplete="tel" required /></div>
      <CityField value={user.city} /><Field label="Address" name="address" defaultValue={user.address} hint="House, street and area." autoComplete="street-address" required minLength={10} />
      <Field label="Note for the rider (optional)" name="note" maxLength={300} />
      <h2>Payment</h2>
      <div className="stack" role="radiogroup" aria-label="Payment" style={{ gap: ".6rem" }}>{ways.map((w, i) => <label className="pay" key={w.id}><input type="radio" name="method" value={w.id} defaultChecked={i === 0} /><span><strong>{w.name}</strong><br /><span className="muted small">{w.text}</span></span></label>)}</div>
    </ActionForm>
    <aside className="box sum nums">{cart.items.map((i) => <SumLine key={i.line} name={i.name} qty={i.qty} price={i.final} stitching={i.stitching} choice={choiceText(i)} />)}<div><span>Delivery</span><span>{ship ? rs(ship) : "Free"}</span></div><div className="total"><span>Total</span><span>{rs(total)}</span></div></aside>
  </div></div>;
}
