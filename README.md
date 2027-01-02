<div align="center">

<img src="public/brand/logo-metallic.png" alt="Royale" width="300">

### Dressed from morning to night

A cloth shop where the sun sets over the Badshahi Masjid while you scroll,<br>and every cloth can be seen from all sides.

**[Visit the shop](https://royales.vercel.app)** · **[Meet the owner](https://github.com/ahmad-ibrahim-aheer)** · **[Instagram](https://www.instagram.com/the_royales.4)**

![Next.js](https://img.shields.io/badge/Next.js-16-111?logo=nextdotjs) ![React](https://img.shields.io/badge/React-19-111?logo=react) ![TypeScript](https://img.shields.io/badge/TypeScript-111?logo=typescript) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-111?logo=postgresql) ![three.js](https://img.shields.io/badge/three.js-111?logo=threedotjs)

<img src="docs/night.webp" alt="The first screen of the shop at night, with the lit Badshahi Masjid under the moon">

</div>

## What makes it different

| | |
|---|---|
| **A day in Lahore** | The first screen is a 3D Badshahi Masjid. Scroll, and sunrise turns into noon, dusk and a starry night. Open the login page and the sky stays exactly as you left it. |
| **See the cloth from all sides** | Slide through the pictures with a finger or the arrows, and look closer at the weave. Switch to the silk view and one picture turns into cloth that folds in your hand. Without photos, the shop draws the cloth in the colour you pick. |
| **From cloth to stitched** | Choose the colour and material first. Take the cloth as it is, or pick a size and a tailor and get it stitched for one fixed price. |
| **Real liquid glass** | Menus and buttons bend the page behind them and mirror it along their edges. One floating pill slides between the choices. |
| **Help on WhatsApp** | A green button on every shop page opens a chat with the shop. Set the number in **Admin > Settings**. |
| **Light, dark or auto** | The new theme opens as a circle from the button you touch. |

<table>
<tr>
<td width="50%"><img src="docs/morning.webp" alt="The first screen in the morning"></td>
<td width="50%"><img src="docs/item.webp" alt="The pictures of a brown cloth, with the choices for colour and stitching"></td>
</tr>
<tr>
<td><img src="docs/login.webp" alt="The login card in front of the masjid at night"></td>
<td><img src="docs/admin.webp" alt="The admin dashboard"></td>
</tr>
</table>

<div align="center"><img src="docs/phone-night.webp" alt="The shop on a phone at night" width="260"> &nbsp; <img src="docs/phone.webp" alt="The bottom of the shop on a phone" width="260"></div>

## What everyone can do

**Visitors** look around, search by word or colour, filter by category, read reviews, fill a cart, order on WhatsApp and track an order with its number.

**Customers** also get:
- cloth in the colour and material they choose, unstitched or stitched by a tailor of the shop
- a cart that moves to the account at login, with items saved for later. An account is only needed to confirm an order
- likes, browsing history and shared links with visit counts
- "Buy now", which goes straight to the checkout
- checkout with cash on delivery, JazzCash or bank transfer, emails about the order, and a page to follow each order and to choose another way to pay
- a review with stars for every item that was delivered to them, in English or Urdu

**Staff** look after the daily work in their own panel:
- add, change, hide and delete items inside the categories the admin made, and run sales
- confirm, ship and cancel orders, check transfers and approve reviews
- help customers: see their account, block it or make a password reset link
- each customer shows who handles them. The first person to message them or to change their order is marked, and a colleague can take over

They do not see revenue, graphs, the team, the activity log, categories or shop settings. They do see phone numbers, addresses and the total of a single order, so give this login only to people you trust.

**Admins** run the whole shop:
- add, change, hide and delete products, categories and sales
- set the colours and materials of each cloth, and turn stitching on or off, with the name, details and price of each tailor
- confirm, ship and cancel orders, add tracking numbers, and check transfers
- see views, likes, orders and order value, by time and by city
- add, block and remove customers and staff. Finished orders stay in the records, and somebody with an open order cannot be removed
- change the delivery price and turn each way to pay on or off, like cash on delivery, in **Settings > Delivery and payment**
- change the other shop settings, and read who changed what

A change in a panel reaches open pages by itself within about 15 seconds.

## How it is built

```mermaid
flowchart LR
  V[Visitor] --> P[Security headers<br>src/proxy.ts]
  P --> S[Shop]
  P --> G[Login pages]
  P --> A[Admin and staff panels]
  S --> R[Server actions<br>and shop rules]
  G --> R
  A --> R
  R --> D[(PostgreSQL)]
  R <--> J[JazzCash]
```

```text
src
├── app
│   ├── (shop)        home, shop, sale, item, cart, checkout, account
│   ├── (gate)        login, sign up, password reset, team login
│   ├── (panel)       admin and staff
│   ├── actions       everything a form can do, checked on the server
│   └── api           live updates, view counts, JazzCash answers
├── components        glass, sliding pill, gallery, silk, masjid, forms, charts
├── scene             the 3D masjid (phones blend pictures of it), the moving cloth and the wall of reviews
├── lib               prices, checkout, login, payments, analytics
└── db                tables, setup and demo items
drizzle               database changes, in order
scripts               takes the pictures of the masjid for phones
tests                 unit tests and browser tests
```

<details>
<summary><b>The database tables</b></summary>

| Table | What it holds |
|---|---|
| `users`, `sessions` | everyone who can log in, and their logged-in devices |
| `categories`, `products`, `sales`, `images` | the shop |
| `cart_items` | carts of customers and visitors, and items saved for later |
| `likes`, `views`, `shares` | customer activity, used for the dashboard |
| `customer_handlers` | which person of the team handles which customer |
| `orders`, `order_items`, `order_emails`, `payments` | orders, their emails and JazzCash attempts |
| `reviews` | what customers say about items they received. Only approved ones are public |
| `settings`, `audit_log` | shop settings and who changed what |

`src/db/schema.ts` describes every table. After you change it, run `npm run db:generate`.

</details>

## From order to delivery

1. The customer places the order. The shop emails them what they ordered and that a salesman will contact them.
2. Staff open the order in **Orders** and press **Message on WhatsApp**. The message is already written.
3. For cash on delivery, staff tick that they contacted the customer, then press **Confirm order**. The customer gets a second email.
4. Staff add the courier and tracking number and press **Mark as shipped**. The customer gets them by email and on `/track`.

One number is used everywhere: the order number (like RY-7K3M9QXT) is made when the customer places the order, tracks it on the home page and on `/track`, and is printed on the parcel label. After the parcel arrives, the customer compares both numbers on the page of the order.

The site cannot send WhatsApp messages by itself. That needs a paid WhatsApp Business API account.

**Order emails** are sent through Gmail. Turn on 2-step verification in your Google account, make an app password at [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords), and add these two settings in Vercel. Then press **Send me a test email** in **Admin > Settings**.

| Name | Value |
|---|---|
| `GMAIL_USER` | the Gmail address |
| `GMAIL_APP_PASSWORD` | the app password, not your normal one |

## Reviews

1. When an order is delivered, its page asks the customer for a review of each item. The same form is on the item page.
2. The review waits in **Reviews** in the panel until an admin or staff member approves it. If the customer changes it later, it waits again.
3. After that it shows under its item and on the wall of reviews at the end of the home page. All star ratings are shown.

With fewer than 5 reviews the home page shows simple cards, and with none it hides the section. Change the size of the lens, how much it shrinks and how fast it settles in `WALL` at the top of `src/scene/lens.ts`. The height is on `.wall` in `src/app/globals.css`.

## Policies and visitor counting

- **Policies:** shipping, returns, privacy and terms are at `/policies/…`. Fees, days and contact details come from **Admin > Settings**. The texts are in `src/lib/policies.ts`. They are a starting point, not legal advice, so read them before you sell.
- **Google Analytics and Meta Pixel:** enter their IDs in **Admin > Settings**. They load after the page, and never for visitors whose browser asks not to be tracked. In Google Analytics, turn off page views from browser history events, or some pages count twice.

## Found on Google

- `/sitemap.xml` lists every visible item and category by itself, the page for Sargodha, and the cloth pages (`src/lib/collections.ts`) that have items. `/robots.txt` keeps carts, accounts and panels out of search.
- Titles and descriptions come from what you write in the admin panel, so write the name, materials and description of each item the way customers would search for them.
- Items, prices and stock are also sent as product data (`src/lib/seo.ts`). Google shows items with real photos better.

## Safe by design

- Prices, stock and totals always come from the database, never from the browser.
- An order is one single step: it happens completely or not at all, and stock can never go below zero.
- Passwords are stored as hashes, the team can turn on two-step login, and repeated login attempts are limited.
- A strict content security policy with a fresh key for every page.

## Start it on your PC

You need Node.js 22 or newer.

```powershell
npm install
npm run setup
npm run dev
```

Open http://localhost:3000. `npm run setup` makes the file `.env.local` with random passwords. The logins are in its `SEED_` lines.

| Who | Where to log in |
|---|---|
| Admin and staff | http://localhost:3000/staff/login |
| Customer | http://localhost:3000/login |

The data is a real PostgreSQL database kept in `.data/db`. To start again, stop the site, delete the `.data` folder and run `npm run setup`. For a shop without demo items, run `npm run setup:empty` instead.

## Put it online for free

1. **Database:** make a free project at neon.com and copy the *pooled* connection string.
2. **Code:** fork this repository, or push your own copy. `.env.local` and `.data` are left out automatically.
3. **Accounts:** on your PC, run this once. It makes the tables and the admin and staff logins from your `.env.local`.
   ```powershell
   $env:DATABASE_URL="paste the Neon string"; npm run setup:empty
   ```
   Use `npm run setup` to include the demo items. Close this PowerShell window afterwards.
4. **Website:** import the repository at vercel.com and add these settings before you deploy:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the Neon string |
   | `AUTH_SECRET` | a new random text of at least 32 characters, not the one from your PC |
   | `SITE_URL` | the shop address, such as `https://royale.vercel.app` |

5. Log in, change the admin password and turn on two-step login in **Settings**.

Vercel's free Hobby plan is for personal, non-commercial use. It is fine for showing the site. Move to a paid plan before you sell.

## Move to another host or database later

The shop needs only Node.js 22 and a PostgreSQL database. It is not tied to Neon or Vercel.

**Another database:** make an empty PostgreSQL database, stop taking orders for a few minutes, and run this on your PC. It copies everything, only reads the old database, and stops if the new one is not empty.

```powershell
$env:DATABASE_URL="the old address"; $env:NEW_DATABASE_URL="the new address"; npm run db:copy
```

Then change `DATABASE_URL` on your host and deploy again.

**Another host:** copy all settings, keep the same `AUTH_SECRET` so that two-step login still works, and run:

```powershell
npm ci; npm run db:migrate; npm run build; npm start
```

Put it behind HTTPS and a proxy that sets `X-Forwarded-For` itself, because the limits on login tries use that address.

## Cloth, colours and stitching

- **Colours and materials:** add them to each product in **Admin > Products**. Without a photo, the shop shows folded cloth in these colours.
- **Your own photos:** open an item in **Admin > Products** and add up to 8 square pictures. A photo keeps its own colour when a visitor picks another one.
- **Silk view:** when you add an item, choose which of its pictures moves as silk. Change it later with "Use as silk" on the page of the product.
- **Stitching:** turn it on or off in **Admin > Tailors**, and set the normal price and the name, details and own price of each tailor. When it is off, the shop sells only the cloth and does not mention stitching. Sales lower the price of the cloth, never the tailoring.
- **Things that are not cloth:** turn off "These items are cloth" in **Admin > Categories** and "our tailors can stitch" on the product.

## JazzCash

- **Transfer:** enter your number and account name in **Admin > Settings**. Customers send the money and type the transaction ID. Check the ID in your JazzCash account, then press **Payment received** on the order. The site cannot check a transfer by itself.
- **Online payment:** needs a JazzCash merchant account. Add `JAZZCASH_MERCHANT_ID`, `JAZZCASH_PASSWORD`, `JAZZCASH_INTEGRITY_SALT` and `JAZZCASH_MODE` (`sandbox` first, then `live`). Make test payments in the sandbox before you go live.

## Tests

```powershell
npm test
npm run build
npm run test:e2e
```

## Logo files

All in `public/brand`: `logo-gold` for dark backgrounds, `logo-for-light` for light ones, `logo-metallic.png` with the original shine, `crown.svg`, and the app icons.

---

<div align="center">

Made by **[Ahmad Ibrahim](https://github.com/ahmad-ibrahim-aheer)**

</div>
