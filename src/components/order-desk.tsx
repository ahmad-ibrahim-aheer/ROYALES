import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, getTableColumns, eq, ne, or } from "drizzle-orm";
import { checkTransfer, mailAgain, saveTracking, setOrderStatus } from "@/app/actions/orders";
import { customerHandlers, getDb, orderEmails, orderItems, orders, payments, users } from "@/db";
import type { User } from "@/lib/auth";
import { nextStatuses } from "@/lib/checkout";
import { dayTime, rs, statusLabel, whatsapp } from "@/lib/format";
import { whatsappText } from "@/lib/letters";
import { getSettings } from "@/lib/settings";
import { mailbox } from "@/lib/smtp";
import { ActionForm, ContactLink } from "./client";
import { HandledBy, Handler } from "./handler";
import { Liquid } from "./liquid";
import { OrderSum } from "./orders";
import { ParcelLabel } from "./parcel";
import { Empty, Field, Status } from "./ui";

/* Orders for the admin and the staff. The pages check who may see them. */
const views = ["all", "pending", "submitted", "confirmed", "shipped", "delivered", "cancelled"] as const;
const verb: Record<string, string> = { confirmed: "Confirm order", shipped: "Mark as shipped", delivered: "Mark as delivered", cancelled: "Cancel order" };
/** Orders that wait for somebody: to be confirmed, or with a payment to check. */
export const ordersToDo = async () => (await getDb()).$count(orders, and(ne(orders.status, "cancelled"), or(eq(orders.status, "pending"), eq(orders.paymentStatus, "submitted"))));

export async function OrderTable({ me, base, asked }: { me: User; base: string; asked?: string }) {
  const show = views.find((v) => v === asked) ?? "all";
  const rows = await (await getDb()).select({ ...getTableColumns(orders), handler: users.id, handlerName: users.name }).from(orders).leftJoin(customerHandlers, eq(customerHandlers.customerId, orders.userId)).leftJoin(users, eq(users.id, customerHandlers.staffId)).where(show === "all" ? undefined : show === "submitted" ? and(eq(orders.paymentStatus, "submitted"), ne(orders.status, "cancelled")) : eq(orders.status, show)).orderBy(desc(orders.id)).limit(300);
  return <div className="stack-lg"><h1>Orders</h1><Liquid className="filters" label="Show">{views.map((v) => <Link key={v} href={`${base}?show=${v}`} aria-current={v === show ? "true" : undefined}>{v === "all" ? "All" : v === "submitted" ? "Payments to check" : statusLabel[v]}</Link>)}</Liquid>
    {rows.length ? <div className="scroll"><table><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>City</th><th>Handled by</th><th>Status</th><th>Payment</th>{me.role === "admin" && <th className="r">Total</th>}</tr></thead><tbody>{rows.map((o) => <tr key={o.id}><td><Link href={`${base}/${o.id}`}>{o.publicId}</Link></td><td>{dayTime(o.createdAt)}</td><td>{o.name}</td><td>{o.city}</td><td><HandledBy id={o.handler} name={o.handlerName} me={me} /></td><td><Status s={o.status} /></td><td><Status s={o.paymentStatus} /></td>{me.role === "admin" && <td className="r">{rs(o.total)}</td>}</tr>)}</tbody></table></div> : <Empty text="No orders here." />}</div>;
}

const Track = ({ o }: { o: typeof orders.$inferSelect }) => <div className="two"><Field label="Courier" name="courier" defaultValue={o.courier} placeholder="TCS, Leopards, M&P" maxLength={40} /><Field label="Tracking number" hint="The one the courier company gives you. Leave empty if there is none." name="trackingNumber" defaultValue={o.trackingNumber} maxLength={40} /></div>;
export async function OrderDesk({ me, base, param }: { me: User; base: string; param: string }) {
  const id = Number(param), db = await getDb();
  const [o] = Number.isSafeInteger(id) && id < 2 ** 31 ? await db.select().from(orders).where(eq(orders.id, id)) : [];
  if (!o) notFound();
  const [items, tries, mails, s] = await Promise.all([db.select().from(orderItems).where(eq(orderItems.orderId, id)), db.select().from(payments).where(eq(payments.orderId, id)).orderBy(desc(payments.createdAt)), db.select().from(orderEmails).where(eq(orderEmails.orderId, id)).orderBy(desc(orderEmails.id)), getSettings()]);
  const steps = nextStatuses(o.status), hidden = <input type="hidden" name="id" value={o.id} />;
  return <div className="stack-lg"><div className="stack" style={{ gap: ".5rem" }}><Link className="small" href={base}>All orders</Link><h1>Order {o.publicId}</h1><div className="row"><Status s={o.status} /><Status s={o.paymentStatus} /><span className="muted">{dayTime(o.createdAt)}</span></div></div>
    <div className="cols"><div className="stack-lg">
      {o.status === "cancelled" && o.paymentStatus === "paid" && <p className="msg bad">This order is cancelled but it was paid. Return {rs(o.total)} to the customer.</p>}
      <section className="stack"><h2>Customer</h2>{o.userId ? <Handler customerId={o.userId} me={me} /> : <p className="muted">The account of this customer was removed.</p>}<p>{o.userId ? <Link href={`/admin/customers/${o.userId}`}>{o.name}</Link> : o.name}, {o.phone}{o.email && `, ${o.email}`}</p><p>{o.address}, {o.city}</p>{o.note && <p className="muted">Note: {o.note}</p>}
        {o.userId && <div><ContactLink customer={o.userId} href={whatsapp(o.phone, whatsappText(o, s))}>Message on WhatsApp</ContactLink></div>}</section>
      <section className="stack"><h2>Next step</h2>
        {o.status === "confirmed" && o.paymentMethod !== "cod" && o.paymentStatus !== "paid" && <p className="msg">This order is not paid yet. Check the payment before you send it.</p>}
        {steps.map((x) => <ActionForm key={x} action={setOrderStatus} submit={verb[x]} kind={`btn ${x === "cancelled" ? "line" : ""}`} confirm={x === "cancelled" ? "Cancel this order? The items go back into stock." : undefined}>{hidden}<input type="hidden" name="to" value={x} />
          {x === "confirmed" && o.paymentMethod === "cod" && <label className="tick"><input type="checkbox" name="spoken" required /> I contacted the customer, and they want this order</label>}{x === "shipped" && <Track o={o} />}</ActionForm>)}
        {!steps.length && <p className="muted">This order is finished.</p>}</section>
      {["confirmed", "shipped"].includes(o.status) && <ParcelLabel number={o.publicId} shop={s.businessName} from={[s.businessAddress, s.contactPhone || s.whatsapp].filter(Boolean).join(", ")} name={o.name} phone={o.phone} address={`${o.address}, ${o.city}`} pay={o.paymentStatus === "paid" ? "Paid. Collect nothing." : o.paymentMethod === "cod" ? `Collect ${rs(o.total)} in cash` : "Payment not received yet"} />}
      {o.status === "shipped" && <section className="stack"><h2>Tracking</h2><ActionForm action={saveTracking} submit="Save tracking" kind="btn line">{hidden}<Track o={o} /></ActionForm></section>}
      <section className="stack"><h2>Payment</h2><p>{statusLabel[o.paymentMethod]}</p>
        {o.transferId && <p>Transaction ID: <strong>{o.transferId}</strong></p>}
        {o.paymentStatus === "submitted" && <><p className="muted">Check in your {o.paymentMethod === "bank_transfer" ? "bank" : "JazzCash"} account that {rs(o.total)} arrived with this ID before you confirm.</p><div className="row">{([["paid", "Payment received"], ["rejected", "Not found"]] as const).map(([r, l]) => <ActionForm key={r} action={checkTransfer} className="" submit={l} kind={`btn ${r === "rejected" ? "line" : ""}`}>{hidden}<input type="hidden" name="result" value={r} /></ActionForm>)}</div></>}
        {tries.length > 0 && <table><thead><tr><th>JazzCash reference</th><th>Result</th><th>Code</th></tr></thead><tbody>{tries.map((t) => <tr key={t.ref}><td>{t.ref}</td><td>{t.status}</td><td>{t.responseCode ?? "None"}</td></tr>)}</tbody></table>}</section>
      <section className="stack"><h2>Emails to the customer</h2>
        {!mailbox() && <p className="muted">Email is not set up yet, so no emails are sent. The admin can see how in Settings.</p>}
        {mails.length > 0 && <table><tbody>{mails.map((m) => <tr key={m.id}><td>{statusLabel[m.status]}</td><td>{dayTime(m.createdAt)}</td><td><span className={`status ${m.error ? "bad" : "good"}`}>{m.error ? "Not sent" : "Sent"}</span>{m.error && <><br /><span className="small muted">{m.error}</span></>}</td></tr>)}</tbody></table>}
        {mailbox() && o.status !== "delivered" && <ActionForm action={mailAgain} className="" submit="Send the email again" kind="btn line sm">{hidden}</ActionForm>}</section>
    </div><OrderSum o={o} items={items} /></div></div>;
}
