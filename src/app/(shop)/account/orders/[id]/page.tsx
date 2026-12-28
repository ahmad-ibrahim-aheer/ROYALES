import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { cancelMyOrder, changePayment, sendTransferId } from "@/app/actions/shop";
import { ActionForm, PayOnline } from "@/components/client";
import { OrderSum, PayWays } from "@/components/orders";
import { Field, Status } from "@/components/ui";
import { getDb, orderItems, orders } from "@/db";
import { pageUser } from "@/lib/auth";
import { dayTime, rs, statusLabel } from "@/lib/format";
import { getSettings } from "@/lib/settings";
export default async function Order({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string; pay?: string }> }) {
  const { id } = await params, q = await searchParams, user = await pageUser("customer", `/account/orders/${id}`), db = await getDb();
  const [o] = await db.select().from(orders).where(and(eq(orders.publicId, id), eq(orders.userId, user.id)));
  if (!o) notFound();
  const [items, s] = await Promise.all([db.select().from(orderItems).where(eq(orderItems.orderId, o.id)), getSettings()]);
  const open = o.status !== "cancelled" && ["unpaid", "rejected"].includes(o.paymentStatus);
  return <div className="stack-lg">
    {q.new && <p className="msg" role="status">Thank you. Your order is placed.</p>}
    {q.pay && o.paymentStatus !== "paid" && <p className="msg bad" role="alert">{q.pay === "pending" ? "JazzCash is still working on your payment. Check again in a few minutes." : "JazzCash did not complete the payment. You were not marked as paid. Try again, or choose another way to pay below."}</p>}
    <div className="stack" style={{ gap: ".5rem" }}><h1>Order {o.publicId}</h1><div className="row"><Status s={o.status} /><Status s={o.paymentStatus} /><span className="muted">{dayTime(o.createdAt)}</span></div></div>
    <div className="cols"><div className="stack-lg">
      {open && o.paymentMethod === "jazzcash_transfer" && <section className="stack"><h2>Pay with JazzCash</h2>
        {o.paymentStatus === "rejected" && <p className="msg bad">We could not find this payment. Check the transaction ID and send it again.</p>}
        {s.jazzcashNumber ? <><ol className="prose" style={{ paddingLeft: "1.3rem", listStyle: "decimal", gap: ".4rem" }}><li>Send <strong>{rs(o.total)}</strong> to JazzCash number <strong className="nums">{s.jazzcashNumber}</strong>{s.jazzcashTitle && <> ({s.jazzcashTitle})</>}.</li><li>Copy the transaction ID from the JazzCash SMS.</li><li>Enter it below.</li></ol>
          <ActionForm action={sendTransferId} submit="Send transaction ID"><input type="hidden" name="order" value={o.publicId} /><Field label="Transaction ID" name="transferId" required minLength={8} maxLength={20} /></ActionForm></>
          : <p className="msg">The shop has not added its JazzCash number yet. Do not send money. We will contact you on {o.phone}.</p>}</section>}
      {o.paymentStatus === "submitted" && <p className="msg">We are checking transaction {o.transferId}. This page updates when it is confirmed.</p>}
      {o.status !== "cancelled" && o.paymentStatus === "unpaid" && o.paymentMethod === "jazzcash_gateway" && <section className="stack"><h2>Pay {rs(o.total)}</h2><PayOnline order={o.publicId} /></section>}
      {open && ["pending", "confirmed"].includes(o.status) && <details className="box" open={!!q.pay}><summary className="label" style={{ cursor: "pointer" }}>Choose another way to pay</summary><div style={{ marginTop: "1.25rem" }}><ActionForm action={changePayment} submit="Change payment" kind="btn line"><input type="hidden" name="order" value={o.publicId} /><PayWays now={o.paymentMethod} /></ActionForm></div></details>}
      <section className="stack" style={{ gap: ".3rem" }}><h2>Delivery</h2><p>{o.name}, {o.phone}</p><p>{o.address}, {o.city}</p>{o.note && <p className="muted">{o.note}</p>}<p className="muted">{statusLabel[o.paymentMethod]}</p></section>
      {o.status === "pending" && open && <ActionForm action={cancelMyOrder} submit="Cancel this order" kind="btn line sm" confirm="Cancel this order?"><input type="hidden" name="order" value={o.publicId} /></ActionForm>}
    </div><OrderSum o={o} items={items} /></div></div>;
}
