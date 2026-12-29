"use client";
import { useActionState } from "react";
import { trackOrder } from "@/app/actions/orders";

const steps = [["pending", "Order placed"], ["confirmed", "Order confirmed"], ["shipped", "On its way"], ["delivered", "Delivered"]];
/** Where an order is, from placed to delivered. */
export function Steps({ status, courier, tracking }: { status: string; courier: string; tracking: string }) {
  const at = steps.findIndex(([s]) => s === status);
  if (at < 0) return <p className="msg bad">This order is cancelled.</p>;
  return <div className="stack"><ol className="steps">{steps.map(([s, label], i) => <li key={s} data-done={i <= at || undefined} aria-current={i === at ? "step" : undefined}>{label}</li>)}</ol>
    {tracking && at > 1 && <p>{courier || "Courier"}, tracking number <strong className="nums">{tracking}</strong></p>}</div>;
}
export function TrackForm({ order }: { order?: string }) {
  const [state, run, busy] = useActionState(trackOrder, null);
  return <><form className="form" action={run} style={{ maxWidth: 420 }}>
    <div className="field"><label htmlFor="t-order">Order number</label><input id="t-order" name="order" defaultValue={order} placeholder="RY-7K3M9QXT" autoCapitalize="characters" autoComplete="off" maxLength={20} required /></div>
    <div className="field"><label htmlFor="t-phone">Mobile number of the order</label><input id="t-phone" name="phone" type="tel" autoComplete="tel" placeholder="0300 1234567" required /></div>
    {state?.error && <p className="msg bad" role="alert">{state.error}</p>}
    <button className="btn" disabled={busy}>{busy ? <><span className="spin" /> Please wait…</> : "Track order"}</button></form>
    {state?.order && <section className="box stack" role="status"><h2>Order {state.order.number}</h2><Steps {...state.order} /></section>}</>;
}
