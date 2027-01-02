import { rs } from "./format";
import { inAdvance, payText } from "./pay";
import { tailorsOf } from "./choice";
import type { Settings } from "./settings";

/** The policies of the shop, written from its settings, so that fees and days are always the ones in use. */
export function policy(slug: string, s: Settings) {
  const sewn = tailorsOf(s).length > 0;
  const free = Number(s.freeShippingOver), days = Number(s.returnDays), name = s.businessName;
  const contact = `## Contact\n\n${[`**${name}**`, s.businessAddress, s.whatsapp && `WhatsApp: ${s.whatsapp}`, s.contactPhone && `Phone: ${s.contactPhone}`, s.contactEmail && `Email: ${s.contactEmail}`].filter(Boolean).map((x) => `- ${x}`).join("\n")}`;
  const counters = [s.gaId && "Google Analytics", s.pixelId && "Meta Pixel"].filter(Boolean).join(" and ");
  const all: Record<string, { title: string; about: string; body: string }> = {
    shipping: { title: "Shipping policy", about: `Delivery fees, times and tracking for orders from ${name}, all over Pakistan`, body: `We deliver all over Pakistan.

## Fee

Delivery costs ${rs(Number(s.shipping))}${free ? `, and is free for orders from ${rs(free)}` : ""}. You see the exact fee before you place the order.

## Before we send it

We contact you on WhatsApp or by phone to confirm your order. ${s.payCod && "We send cash on delivery orders only after you confirm."}${inAdvance(s) && ` Orders with ${inAdvance(s)} are sent after the payment has arrived.`}

## Time

In Sargodha orders usually arrive ${s.localDeliveryTime} after you confirm, and in the rest of Pakistan ${s.deliveryTime}. ${sewn ? "Stitched clothes and pre-orders" : "Pre-orders"} take longer. We tell you the expected date when we contact you.

## Tracking

When your order is on its way, you get an email. You can follow it any time on the [tracking page](/track) with your order number. The same number is on your parcel, so you can check that it is yours.` },
    returns: { title: "Returns and exchange", about: `How to return or exchange an item you bought from ${name}`, body: `## Wrong or damaged items

If you get a wrong or damaged item, send us a photo on WhatsApp as soon as you can. We exchange it or give your money back, and we pay for the delivery. This also counts when the cloth is not the colour you ordered.

## Change of mind

${days ? `You can return or exchange an item within ${days} days after it arrives. It must be unused, unwashed and uncut, with its packing. You pay for sending it back.` : "We do not take back items because of a change of mind."}

${sewn ? "## Stitched clothes\n\nClothes stitched for you in your size cannot be returned, unless we made a mistake or the cloth is damaged.\n\n" : ""}## Money back

After we get the item and check it, we return the money by JazzCash or bank transfer. The delivery fee is only returned when the mistake was ours.` },
    privacy: { title: "Privacy policy", about: `What ${name} knows about you, why, and what you can do about it`, body: `## What we keep

- Your name, email, mobile number, city and address, to deliver your orders and to contact you about them
- Your orders and how you paid. We never see or keep your card number or your JazzCash PIN
- The items you like, share and look at while you are logged in
- The reviews you write. After we check one, everyone can see it with the name you chose for it
- Your password, only in a scrambled form that nobody can read

## Who gets it

We do not sell your data. Only these get the part they need: the courier who brings your order, ${sewn ? "the tailor who stitches it, " : ""}JazzCash or the bank when you pay that way, Google (Gmail) for order emails, WhatsApp when we write to you there, and Vercel and Neon, who run this website and its database.

## Cookies

We use cookies to keep you logged in and to remember your cart and your theme. ${counters ? `We also use ${counters} to count visits and to see which items and ads work. They set their own cookies and get the pages you open in the shop and the items and total of an order, but not your name, phone number or address. They are off when your browser asks sites not to track you.` : "We do not use cookies for ads."}

## Your choices

You can change your details in your [profile](/account/profile) and clear your [browsing history](/account/history). To get a copy of your data or to have your account deleted, contact us. We may need to keep past orders for our accounts.

## Safety

The connection to this website is always encrypted (HTTPS). Only our team can open your orders, and we record who changes them.` },
    terms: { title: "Terms", about: `The terms for buying from ${name}`, body: `By ordering from ${name} you agree to these terms.

## Orders

Your order is a request to buy. It is accepted when we confirm it. We can cancel an order when we cannot reach you, when an item is not available or when a price was clearly wrong. If you already paid, you get your money back.

## Prices and payment

Prices are in Pakistani rupees. The delivery fee${sewn ? " and tailoring are" : " is"} shown before you order. You can pay with ${payText(s)}.

## Pre-orders

An item marked as pre-order is not in stock yet. We tell you the expected date before we confirm the order.

## Colours

We try to show colours as they are. Cloth can still look a little different on your screen, in other light and from one roll to the next.

## Your account

Keep your password to yourself and give us a correct mobile number and address.

## Law

These terms follow the law of Pakistan. See also [shipping](/policies/shipping), [returns and exchange](/policies/returns) and [privacy](/policies/privacy).` },
  };
  const p = Object.hasOwn(all, slug) ? all[slug] : undefined;
  return p && { ...p, body: `${p.body}\n\n${contact}` };
}
