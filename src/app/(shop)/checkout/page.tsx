import { redirect } from "next/navigation";
import { checkOut } from "@/app/actions/shop";
import { ActionForm } from "@/components/client";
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
  const [cart, s] = await Promise.all([getCart(user.id), getSettings()]);
  if (!cart.ready) redirect("/cart");
  const ship = shippingFor(cart.subtotal, s), total = cart.subtotal + ship;
  return <div className="wrap page stack-lg"><h1>Check out</h1><div className="cols">
    <ActionForm action={checkOut} submit={`Place order for ${rs(total)}`}>
      <input type="hidden" name="expectedTotal" value={total} />
      <h2>Delivery</h2>
      <div className="two"><Field label="Name" name="name" defaultValue={user.name} autoComplete="name" required /><Field label="Mobile number" name="phone" type="tel" defaultValue={user.phone} autoComplete="tel" required /></div>
      <CityField value={user.city} /><Field label="Address" name="address" defaultValue={user.address} hint="House, street and area." autoComplete="street-address" required minLength={10} />
      <Field label="Note for the rider (optional)" name="note" maxLength={300} />
      <h2>Payment</h2>
      <PayWays />
    </ActionForm>
    <aside className="box sum nums">{cart.items.map((i) => <SumLine key={i.line} name={i.name} qty={i.qty} price={i.final} stitching={i.stitching} choice={choiceText(i)} />)}<div><span>Delivery</span><span>{ship ? rs(ship) : "Free"}</span></div><div className="total"><span>Total</span><span>{rs(total)}</span></div></aside>
  </div></div>;
}
