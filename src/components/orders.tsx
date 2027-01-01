import Link from "next/link";
import type { orderItems, orders } from "@/db";
import { day, rs } from "@/lib/format";
import { choiceText } from "@/lib/choice";
import { payWays } from "@/lib/pay";
import type { Settings } from "@/lib/settings";
import { Empty, Status } from "./ui";
export const OrderList = ({ rows }: { rows: (typeof orders.$inferSelect)[] }) => rows.length ? (
  <div className="scroll"><table><thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Payment</th><th className="r">Total</th></tr></thead>
    <tbody>{rows.map((o) => <tr key={o.id}><td><Link href={`/account/orders/${o.publicId}`}>{o.publicId}</Link></td><td>{day(o.createdAt)}</td><td><Status s={o.status} /></td><td><Status s={o.paymentStatus} /></td><td className="r">{rs(o.total)}</td></tr>)}</tbody></table></div>
) : <Empty text="You have not ordered anything yet." href="/shop" action="Go to the shop" />;
/** The ways to pay, on the checkout and on an order that is not paid yet. */
export const PayWays = ({ now, s }: { now?: string; s: Settings }) => { const ways = payWays(s), first = ways.find((w) => w === now) ?? ways[0]; return <div className="stack" role="radiogroup" aria-label="Payment" style={{ gap: ".6rem" }}>{([
  ["cod", "Cash on delivery", "Pay the rider when your order arrives."],
  ["jazzcash_transfer", "JazzCash transfer", "Send the money from your JazzCash app, then give us the transaction ID."],
  ["bank_transfer", "Bank transfer", "Send the money from your bank app, then give us the transaction ID."],
  ["jazzcash_gateway", "JazzCash online", "Pay on the JazzCash page with your wallet or card."],
] as const).filter(([id]) => ways.includes(id)).map(([id, name, text]) => <label className="pay" key={id}><input type="radio" name="method" value={id} defaultChecked={id === first} /><span><strong>{name}</strong><br /><span className="muted small">{text}</span></span></label>)}</div>; };
/** One item in a total: the cloth, how it was chosen, and the tailoring on its own line. */
export const SumLine = ({ name, qty, price, stitching, choice, preorder }: { name: string; qty: number; price: number; stitching: number; choice: string; preorder?: boolean }) => <>
  <div><span>{qty} × {name}{choice && <><br /><span className="small muted">{choice}</span></>}{preorder && <><br /><span className="small">Pre-order</span></>}</span><span>{rs(price * qty)}</span></div>
  {stitching > 0 && <div><span>{qty} × Tailoring</span><span>{rs(stitching * qty)}</span></div>}
</>;
export const OrderSum = ({ o, items }: { o: typeof orders.$inferSelect; items: (typeof orderItems.$inferSelect)[] }) => (
  <div className="box sum nums">{items.map((i) => <SumLine key={i.id} name={i.name} qty={i.qty} price={i.unitPrice} stitching={i.stitching} choice={choiceText(i)} preorder={i.preorder} />)}<div><span>Delivery</span><span>{o.shipping ? rs(o.shipping) : "Free"}</span></div><div className="total"><span>Total</span><span>{rs(o.total)}</span></div></div>
);
