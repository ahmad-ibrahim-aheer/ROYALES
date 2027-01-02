import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { cancelMyOrder, changePayment, sendTransferId } from "@/app/actions/shop";
import { ActionForm, PayOnline } from "@/components/client";
import { Count } from "@/components/counting";
import { OrderSum, PayWays } from "@/components/orders";
import { MatchParcel } from "@/components/parcel";
import { Steps } from "@/components/track";
import { Field, Status } from "@/components/ui";
import { categories, getDb, orderItems, orders, products, reviews } from "@/db";
import { pageUser } from "@/lib/auth";
import { isVisible } from "@/lib/catalog";
import { dayTime, isTransfer, rs, statusLabel, whatsapp } from "@/lib/format";
import { payWays } from "@/lib/pay";
import { getSettings } from "@/lib/settings";
export default async function Order({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string; pay?: string }> }) {
  const { id } = await params, q = await searchParams, user = await pageUser("customer", `/account/orders/${id}`), db = await getDb();
  const [o] = await db.select().from(orders).where(and(eq(orders.publicId, id), eq(orders.userId, user.id)));
  if (!o) notFound();
  const [items, s, sold] = await Promise.all([db.select().from(orderItems).where(eq(orderItems.orderId, o.id)), getSettings(), o.status === "delivered" ? db.selectDistinct({ id: products.id, name: products.name, slug: products.slug, written: reviews.id }).from(orderItems).innerJoin(products, eq(products.id, orderItems.productId)).innerJoin(categories, eq(categories.id, products.categoryId)).leftJoin(reviews, and(eq(reviews.productId, products.id), eq(reviews.userId, user.id))).where(and(eq(orderItems.orderId, o.id), isVisible)) : []]);
  const open = o.status !== "cancelled" && ["unpaid", "rejected"].includes(o.paymentStatus), bank = o.paymentMethod === "bank_transfer", account = bank ? s.bankAccount : s.jazzcashNumber, owner = bank ? s.bankTitle : s.jazzcashTitle;
  return <div className="stack-lg">
    {q.new && <Count hit={{ event: "purchase", order: o.publicId, value: o.total, items: items.map((i) => ({ id: i.productId ?? 0, name: i.name, qty: i.qty })) }} />}
    {q.new && <p className="msg" role="status">Thank you. Your order is placed. Our salesman will contact you on {o.phone} to confirm it.</p>}
    {q.pay && o.paymentStatus !== "paid" && <p className="msg bad" role="alert">{q.pay === "pending" ? "JazzCash is still working on your payment. Check again in a few minutes." : "JazzCash did not complete the payment. You were not marked as paid. Try again, or choose another way to pay below."}</p>}
    <div className="stack" style={{ gap: ".5rem" }}><h1>Order {o.publicId}</h1><div className="row"><Status s={o.status} /><Status s={o.paymentStatus} /><span className="muted">{dayTime(o.createdAt)}</span></div></div>
    <div className="cols"><div className="stack-lg">
      {o.status !== "cancelled" && <Steps status={o.status} courier={o.courier} tracking={o.trackingNumber} />}
      {["shipped", "delivered"].includes(o.status) && <MatchParcel number={o.publicId} />}
      {sold.length > 0 && <section className="stack"><h2>How do you like it?</h2><p className="muted">Your review helps other customers to choose.</p><ul className="stack">{sold.map((p) => <li key={p.id} className="row between"><span>{p.name}</span><Link className="btn line sm" href={`/p/${p.slug}#review`}>{p.written ? "Change your review" : "Write a review"}</Link></li>)}</ul></section>}
      {o.status === "pending" && s.whatsapp && <div><a className="btn line" href={whatsapp(s.whatsapp, `Hello, I want to confirm my order ${o.publicId} for ${rs(o.total)}.`)} target="_blank" rel="noopener noreferrer">Confirm on WhatsApp</a></div>}
      {open && isTransfer(o.paymentMethod) && <section className="stack"><h2>{bank ? "Pay by bank transfer" : "Pay with JazzCash"}</h2>
        {o.paymentStatus === "rejected" && <p className="msg bad">We could not find this payment. Check the transaction ID and send it again.</p>}
        {account ? <><ol className="prose" style={{ paddingLeft: "1.3rem", listStyle: "decimal", gap: ".4rem" }}><li>Send <strong>{rs(o.total)}</strong> to {bank ? `${s.bankName || "bank"} account` : "JazzCash number"} <strong className="nums" style={{ overflowWrap: "anywhere" }}>{account}</strong>{owner && <> ({owner})</>}.</li><li>Copy the transaction ID from the {bank ? "bank app" : "JazzCash SMS"}.</li><li>Enter it below.</li></ol>
          <ActionForm action={sendTransferId} submit="Send transaction ID"><input type="hidden" name="order" value={o.publicId} /><Field label="Transaction ID" name="transferId" required minLength={6} maxLength={30} /></ActionForm></>
          : <p className="msg">The shop has not added its {bank ? "bank account" : "JazzCash number"} yet. Do not send money. We will contact you on {o.phone}.</p>}</section>}
      {o.paymentStatus === "submitted" && <p className="msg">We are checking transaction {o.transferId}. This page updates when it is confirmed.</p>}
      {o.status !== "cancelled" && o.paymentStatus === "unpaid" && o.paymentMethod === "jazzcash_gateway" && <section className="stack"><h2>Pay {rs(o.total)}</h2><PayOnline order={o.publicId} /></section>}
      {open && ["pending", "confirmed"].includes(o.status) && payWays(s).some((w) => w !== o.paymentMethod) && <details className="box" open={!!q.pay}><summary className="label" style={{ cursor: "pointer" }}>Choose another way to pay</summary><div style={{ marginTop: "1.25rem" }}><ActionForm action={changePayment} submit="Change payment" kind="btn line"><input type="hidden" name="order" value={o.publicId} /><PayWays now={o.paymentMethod} s={s} /></ActionForm></div></details>}
      <section className="stack" style={{ gap: ".3rem" }}><h2>Delivery</h2><p>{o.name}, {o.phone}</p><p>{o.address}, {o.city}</p>{o.note && <p className="muted">{o.note}</p>}<p className="muted">{statusLabel[o.paymentMethod]}</p></section>
      {o.status === "pending" && open && <ActionForm action={cancelMyOrder} submit="Cancel this order" kind="btn line sm" confirm="Cancel this order?"><input type="hidden" name="order" value={o.publicId} /></ActionForm>}
    </div><OrderSum o={o} items={items} /></div></div>;
}
