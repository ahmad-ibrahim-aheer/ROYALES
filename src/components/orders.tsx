import Link from "next/link";
import type { orderItems, orders } from "@/db";
import { day, rs } from "@/lib/format";
import { Empty, Status } from "./ui";
export const OrderList = ({ rows }: { rows: (typeof orders.$inferSelect)[] }) => rows.length ? (
  <div className="scroll"><table><thead><tr><th>Order</th><th>Date</th><th>Status</th><th>Payment</th><th className="r">Total</th></tr></thead>
    <tbody>{rows.map((o) => <tr key={o.id}><td><Link href={`/account/orders/${o.publicId}`}>{o.publicId}</Link></td><td>{day(o.createdAt)}</td><td><Status s={o.status} /></td><td><Status s={o.paymentStatus} /></td><td className="r">{rs(o.total)}</td></tr>)}</tbody></table></div>
) : <Empty text="You have not ordered anything yet." href="/shop" action="Go to the shop" />;
export const OrderSum = ({ o, items }: { o: typeof orders.$inferSelect; items: (typeof orderItems.$inferSelect)[] }) => (
  <div className="box sum nums">{items.map((i) => <div key={i.id}><span>{i.qty} × {i.name}{i.size && `, ${i.size}`}</span><span>{rs(i.unitPrice * i.qty)}</span></div>)}<div><span>Delivery</span><span>{o.shipping ? rs(o.shipping) : "Free"}</span></div><div className="total"><span>Total</span><span>{rs(o.total)}</span></div></div>
);
