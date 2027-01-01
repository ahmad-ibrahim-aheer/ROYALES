import Link from "next/link";
import { updateCart } from "@/app/actions/shop";
import { Window } from "@/components/art";
import { ActionForm, AutoSelect } from "@/components/client";
import { Empty, Price } from "@/components/ui";
import { getUser } from "@/lib/auth";
import { cartOwner } from "@/lib/cart-owner";
import { choiceText } from "@/lib/choice";
import { colourList, rs } from "@/lib/format";
import { getCart } from "@/lib/mine";
import { getSettings, shippingFor } from "@/lib/settings";
export const metadata = { title: "Cart", robots: { index: false } };
type Item = Awaited<ReturnType<typeof getCart>>["items"][number];
const Do = ({ line, what, label, bad }: { line: number; what: string; label: string; bad?: boolean }) => (
  <ActionForm action={updateCart} className="" submit={label} kind={`link ${bad ? "bad" : ""}`}><input type="hidden" name="line" value={line} /><input type="hidden" name="do" value={what} /></ActionForm>
);
const Line = ({ i }: { i: Item }) => (
  <li>
    <Window art={i.art} imageId={i.imageId} colours={i.colours} tone={colourList(i.colours).find((c) => c.name === i.colour)?.hex} name={i.name} />
    <div className="grow stack" style={{ gap: ".25rem" }}>
      <h3>{i.visible ? <Link href={`/p/${i.slug}`}>{i.name}</Link> : i.name}</h3>{choiceText(i) && <p className="small muted">{choiceText(i)}</p>}<Price p={i} />{i.stitching > 0 && <p className="small nums">Tailoring {rs(i.stitching)}</p>}
      {!i.visible ? <p className="small status bad">No longer sold</p> : i.problem ? <p><span className="status bad">Not sold this way any more. Remove it and choose again</span></p> : !i.saved && i.stock < i.wanted && <p><span className={`status ${i.preorder ? "wait" : "bad"}`}>{i.preorder ? "Pre-order" : i.stock ? `Only ${i.stock} left` : "Sold out"}</span></p>}
      <div className="row"><Do line={i.line} what={i.saved ? "back" : "save"} label={i.saved ? "Move to cart" : "Save for later"} /><Do line={i.line} what="remove" label="Remove" bad /></div>
    </div>
    {!i.saved && <ActionForm action={updateCart} className="stack"><input type="hidden" name="line" value={i.line} /><input type="hidden" name="do" value="qty" />
      <AutoSelect name="qty" value={i.qty} label={["Quantity of " + i.name, choiceText(i)].filter(Boolean).join(", ")} options={[...new Set([...Array(i.preorder ? 20 : Math.min(20, Math.max(1, i.stock))).keys()].map((n) => n + 1).concat(i.qty))]} /></ActionForm>}
  </li>
);
export default async function CartPage() {
  const user = await getUser(), owner = await cartOwner(user);
  const [cart, s] = await Promise.all([owner ? getCart(owner) : { items: [], saved: [], subtotal: 0, ready: false }, getSettings()]);
  const ship = shippingFor(cart.subtotal, s), left = Number(s.freeShippingOver) - cart.subtotal;
  return <div className="wrap page stack-lg"><h1>Your cart</h1>
    {cart.items.length ? <div className="cols"><ul className="lines">{cart.items.map((i) => <Line key={i.line} i={i} />)}</ul>
      <aside className="box stack"><div className="sum nums"><div><span>Items</span><span>{rs(cart.subtotal)}</span></div><div><span>Delivery</span><span>{ship ? rs(ship) : "Free"}</span></div><div className="total"><span>Total</span><span>{rs(cart.subtotal + ship)}</span></div></div>
        {ship > 0 && left > 0 && <p className="small muted">Add {rs(left)} more for free delivery.</p>}
        {cart.ready ? <><Link className="btn" href="/checkout">Check out</Link>{!user && <p className="small muted">Next you log in or create an account. Your cart is kept, and you can follow your order there.</p>}</> : <p className="msg bad">Fix the marked items before you check out.</p>}</aside></div>
      : <Empty text="Your cart is empty." href="/shop" action="Find something you like" />}
    {cart.saved.length > 0 && <section><div className="head"><h2>Saved for later</h2></div><ul className="lines">{cart.saved.map((i) => <Line key={i.line} i={i} />)}</ul></section>}
  </div>;
}
