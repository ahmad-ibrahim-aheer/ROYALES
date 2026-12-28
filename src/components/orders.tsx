import Link from "next/link";
import type { orderItems, orders } from "@/db";
import { day, rs } from "@/lib/format";
import { choiceText } from "@/lib/choice";
import { Empty, Status } from "./ui";
export const OrderList = ({ rows }: { rows: (typeof orders.$inferSelect)[] }) => rows.length ? (
  <div className="scroll"><table><thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Payment</th><th className="r">Total</th></tr></thead>
    <tbody>{rows.map((o) => <tr key={o.id}><td><Link href={`/account/orders/${o.publicId}`}>{o.publicId}</Link></td><td>{day(o.createdAt)}</td><td><Status s={o.status} /></td><td><Status s={o.paymentStatus} /></td><td className="r">{rs(o.total)}</td></tr>)}</tbody></table></div>
) : <Empty text="You have not ordered anything yet." href="/shop" action="Go to the shop" />;
/** One item in a total: the cloth, how it was chosen, and the tailoring on its own line. */
export const SumLine = ({ name, qty, price, stitching, choice }: { name: string; qty: number; price: number; stitching: number; choice: string }) => <>
  <div><span>{qty} × {name}{choice && <><br /><span className="small muted">{choice}</span></>}</span><span>{rs(price * qty)}</span></div>
  {stitching > 0 && <div><span>{qty} × Tailoring</span><span>{rs(stitching * qty)}</span></div>}
</>;
export const OrderSum = ({ o, items }: { o: typeof orders.$inferSelect; items: (typeof orderItems.$inferSelect)[] }) => (
  <div className="box sum nums">{items.map((i) => <SumLine key={i.id} name={i.name} qty={i.qty} price={i.unitPrice} stitching={i.stitching} choice={choiceText(i)} />)}<div><span>Delivery</span><span>{o.shipping ? rs(o.shipping) : "Free"}</span></div><div className="total"><span>Total</span><span>{rs(o.total)}</span></div></div>
);
