import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { checkTransfer, setOrderStatus } from "@/app/actions/admin";
import { ActionForm } from "@/components/client";
import { OrderSum } from "@/components/orders";
import { Status } from "@/components/ui";
import { getDb, orderItems, orders, payments } from "@/db";
import { pageUser } from "@/lib/auth";
import { nextStatuses } from "@/lib/checkout";
import { dayTime, rs, statusLabel } from "@/lib/format";
const verb: Record<string, string> = { confirmed: "Confirm order", shipped: "Mark as shipped", delivered: "Mark as delivered", cancelled: "Cancel order" };
export default async function Order({ params }: { params: Promise<{ id: string }> }) {
  await pageUser("admin");
  const id = Number((await params).id), db = await getDb();
  const [o] = Number.isSafeInteger(id) && id < 2 ** 31 ? await db.select().from(orders).where(eq(orders.id, id)) : [];
  if (!o) notFound();
  const [items, tries] = await Promise.all([db.select().from(orderItems).where(eq(orderItems.orderId, id)), db.select().from(payments).where(eq(payments.orderId, id)).orderBy(desc(payments.createdAt))]);
  return <div className="stack-lg"><div className="stack" style={{ gap: ".5rem" }}><Link className="small" href="/admin/orders">All orders</Link><h1>Order {o.publicId}</h1><div className="row"><Status s={o.status} /><Status s={o.paymentStatus} /><span className="muted">{dayTime(o.createdAt)}</span></div></div>
    <div className="cols"><div className="stack-lg">
      {o.status === "cancelled" && o.paymentStatus === "paid" && <p className="msg bad">This order is cancelled but it was paid. Return {rs(o.total)} to the customer.</p>}
      <section className="stack"><h2>Next step</h2><div className="row">{nextStatuses(o.status).map((s) => <ActionForm key={s} action={setOrderStatus} className="" submit={verb[s]} kind={`btn ${s === "cancelled" ? "line" : ""}`} confirm={s === "cancelled" ? "Cancel this order? The items go back into stock." : undefined}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="to" value={s} /></ActionForm>)}{!nextStatuses(o.status).length && <p className="muted">This order is finished.</p>}</div></section>
      <section className="stack"><h2>Payment</h2><p>{statusLabel[o.paymentMethod]}</p>
        {o.transferId && <p>Transaction ID: <strong>{o.transferId}</strong></p>}
        {o.paymentStatus === "submitted" && <><p className="muted">Check in your JazzCash account that {rs(o.total)} arrived with this ID before you confirm.</p><div className="row">{([["paid", "Payment received"], ["rejected", "Not found"]] as const).map(([r, l]) => <ActionForm key={r} action={checkTransfer} className="" submit={l} kind={`btn ${r === "rejected" ? "line" : ""}`}><input type="hidden" name="id" value={o.id} /><input type="hidden" name="result" value={r} /></ActionForm>)}</div></>}
        {tries.length > 0 && <table><thead><tr><th>JazzCash reference</th><th>Result</th><th>Code</th></tr></thead><tbody>{tries.map((t) => <tr key={t.ref}><td>{t.ref}</td><td>{t.status}</td><td>{t.responseCode ?? "None"}</td></tr>)}</tbody></table>}</section>
      <section className="stack" style={{ gap: ".3rem" }}><h2>Delivery</h2><p><Link href={`/admin/customers/${o.userId}`}>{o.name}</Link>, {o.phone}</p><p>{o.address}, {o.city}</p>{o.note && <p className="muted">Note: {o.note}</p>}</section>
    </div><OrderSum o={o} items={items} /></div></div>;
}
