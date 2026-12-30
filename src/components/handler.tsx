import { handleCustomer } from "@/app/actions/orders";
import { getDb } from "@/db";
import type { User } from "@/lib/auth";
import { dayTime } from "@/lib/format";
import { handlerOf } from "@/lib/handler";
import { ActionForm } from "./client";
/** The name in the lists: "You", a colleague, or nobody. */
export const HandledBy = ({ id, name, me }: { id: string | null; name: string | null; me: User }) => id ? <span className={`status ${id === me.id ? "good" : "wait"}`}>{id === me.id ? "You" : name}</span> : <span className="muted">Nobody yet</span>;
/** Shows on an order and on a customer who looks after them, so that two people do not contact the same customer. */
export async function Handler({ customerId, me }: { customerId: string; me: User }) {
  const h = await handlerOf(await getDb(), customerId), id = <input type="hidden" name="id" value={customerId} />;
  if (h?.staffId === me.id) return <p className="msg">You are handling this customer since {dayTime(h.since)}.</p>;
  if (h) return <div className="msg bad stack"><p><strong>{h.name} is handling this customer</strong> since {dayTime(h.since)}. Ask them before you contact the customer or change an order.</p><ActionForm action={handleCustomer} className="" submit="Take over" kind="btn line sm" confirm={`Take this customer over from ${h.name}?`}>{id}<input type="hidden" name="take" value="on" /></ActionForm></div>;
  return <div className="row"><p className="muted">Nobody is handling this customer yet.</p><ActionForm action={handleCustomer} className="" submit="I will handle this customer" kind="btn line sm">{id}</ActionForm></div>;
}
