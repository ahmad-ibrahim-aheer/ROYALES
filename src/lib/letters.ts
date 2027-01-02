import type { orderItems, orders } from "@/db";
import { choiceText } from "./choice";
import { rs, statusLabel } from "./format";
import type { Settings } from "./settings";

type Order = typeof orders.$inferSelect;
const safe = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const first = (name: string) => name.split(" ")[0];
const sameNo = (o: Order) => `The number on your parcel is the same as your order number: ${o.publicId}. Please check it when the parcel arrives.`;
/** What the shop writes to a customer when an order reaches a state. No letter for the other states. */
const news: Partial<Record<Order["status"], (o: Order) => { subject: string; text: string[] }>> = {
  pending: (o) => ({ subject: `We got your order ${o.publicId}`, text: ["Thank you for your order.", `Our salesman will contact you on WhatsApp or by phone at ${o.phone} to confirm it. We send your order after that.`] }),
  confirmed: (o) => ({ subject: `Your order ${o.publicId} is confirmed`, text: ["Your order is confirmed. We are getting it ready and will email you when it is on its way.", sameNo(o)] }),
  shipped: (o) => ({ subject: `Your order ${o.publicId} is on its way`, text: [o.trackingNumber ? `Your order is on its way with ${o.courier || "our courier"}. The tracking number is ${o.trackingNumber}.` : "Your order is on its way.", ...(o.paymentMethod === "cod" ? [`Please keep ${rs(o.total)} ready for the rider.`] : []), sameNo(o)] }),
  cancelled: (o) => ({ subject: `Your order ${o.publicId} is cancelled`, text: ["Your order is cancelled. If you did not expect this, please contact us."] }),
};
export function letter(o: Order, items: (typeof orderItems.$inferSelect)[], s: Settings, site: string) {
  const n = news[o.status]?.(o); if (!n) return null;
  const list = items.map((i) => `${i.qty} × ${i.name}${choiceText(i) && ` (${choiceText(i)})`}${i.preorder ? ", pre-order" : ""}`);
  const facts = [`Delivery: ${o.shipping ? rs(o.shipping) : "free"}`, `Total: ${rs(o.total)}`, `Payment: ${statusLabel[o.paymentMethod]}`], link = `${site}/track?order=${o.publicId}`;
  const contact = [s.whatsapp && `WhatsApp ${s.whatsapp}`, s.contactEmail].filter(Boolean).join(", "), hello = `Hello ${first(o.name)},`, p = (x: string) => `<p style="margin:0 0 14px">${safe(x)}</p>`;
  return {
    subject: n.subject,
    text: [hello, ...n.text, `Order ${o.publicId}\n${[...list, ...facts].join("\n")}`, `Follow your order: ${link}`, [s.businessName, contact].filter(Boolean).join("\n")].join("\n\n"),
    html: `<div style="font:16px/1.5 Arial,sans-serif;color:#111;max-width:520px;margin:auto;padding:24px"><p style="font-size:22px;letter-spacing:3px;margin:0 0 20px"><strong>${safe(s.businessName.toUpperCase())}</strong></p>${[hello, ...n.text].map(p).join("")}<div style="border:1px solid #ddd;border-radius:12px;padding:16px;margin:0 0 18px"><strong>Order ${safe(o.publicId)}</strong><br>${[...list, ...facts].map(safe).join("<br>")}</div><p style="margin:0 0 20px"><a href="${safe(link)}" style="background:#111;color:#fff;text-decoration:none;padding:12px 20px;border-radius:99px;display:inline-block">Follow your order</a></p>${contact ? `<p style="color:#666;font-size:14px;margin:0">${safe(contact)}</p>` : ""}</div>`,
  };
}
/** The WhatsApp message a salesman sends to the customer. */
export const whatsappText = (o: Order, s: Settings) => {
  const hello = `Hello ${first(o.name)}, this is ${s.businessName}.`, about = `your order ${o.publicId} for ${rs(o.total)}`;
  return o.status === "pending" ? `${hello} We got ${about}, ${statusLabel[o.paymentMethod].toLowerCase()}, to ${o.address}, ${o.city}. Do you confirm it?`
    : o.status === "confirmed" ? `${hello} ${about[0].toUpperCase()}${about.slice(1)} is confirmed. We will tell you when it is on its way.`
    : o.status === "shipped" ? `${hello} ${about[0].toUpperCase()}${about.slice(1)} is on its way${o.trackingNumber ? ` with ${o.courier || "our courier"}, tracking number ${o.trackingNumber}` : ""}. The same order number is on the parcel.` : `${hello} This is about ${about}.`;
};
