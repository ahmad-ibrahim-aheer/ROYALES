import { expect, test } from "@playwright/test";
import { createHmac } from "node:crypto";
import { customer, env, login, team } from "./help";
test("a visitor fills a cart, logs in to check out and keeps the cart", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage(), add = async () => { await page.goto("/p/festive-shine"); await page.getByText("Satin", { exact: true }).click(); await page.getByRole("button", { name: "Add to cart" }).click(); await expect(page.getByText("Added to your cart.")).toBeVisible(); };
  await page.goto("/cart"); await expect(page.getByText("Your cart is empty.")).toBeVisible(); await add(); await page.goto("/cart"); await page.getByLabel("Quantity of Festive Shine").selectOption("2"); await expect(page.locator(".total")).toContainText("Rs 25,000");
  const other = await (await browser.newContext()).newPage(); await other.goto("/cart"); await expect(other.getByText("Your cart is empty.")).toBeVisible();
  await page.getByRole("link", { name: "Check out" }).click(); await expect(page).toHaveURL(/login\?next=%2Fcheckout/); await expect(page.getByText("Your cart is kept.")).toBeVisible();
  await login(page, env.SEED_CUSTOMER_EMAIL, env.SEED_CUSTOMER_PASSWORD); await page.waitForURL("**/checkout"); await expect(page.locator(".sum")).toContainText("2 × Festive Shine"); await expect(page.getByRole("button", { name: /Place order/ })).toBeVisible();
  // the cart is in the account now, and no longer in the browser
  await page.context().clearCookies(); await page.goto("/cart"); await expect(page.getByText("Your cart is empty.")).toBeVisible();
  // one item in both carts becomes one line
  await add(); await page.goto("/login"); await login(page, env.SEED_CUSTOMER_EMAIL, env.SEED_CUSTOMER_PASSWORD); await page.waitForURL("**/account"); await page.goto("/cart"); await expect(page.getByLabel("Quantity of Festive Shine")).toHaveValue("2"); await page.getByRole("button", { name: "Remove" }).click(); await expect(page.getByText("Your cart is empty.")).toBeVisible();
});
test("customer likes, shares, history, cart, JazzCash transfer and analytics", async ({ browser }) => {
  const me = await customer(browser, "Rabia Test"), admin = await team(browser);
  await me.goto("/p/winter-warm");
  const like = me.locator(".like.big"); await like.click(); await expect(like).toHaveAttribute("aria-pressed", "true");
  await me.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await me.getByRole("button", { name: "Copy link" }).click(); await expect(me.getByText("Link copied")).toBeVisible();
  const link = await me.evaluate(() => navigator.clipboard.readText()); expect(link).toContain("?s=");
  const friend = await (await browser.newContext()).newPage(); await friend.goto(link); await friend.waitForTimeout(700);
  await me.goto("/account/likes"); await expect(me.getByRole("link", { name: "Winter Warm" })).toBeVisible();
  await me.goto("/account/history"); await expect(me.getByRole("link", { name: "Winter Warm" })).toBeVisible();
  await me.goto("/account/shares"); await expect(me.getByRole("row", { name: /Winter Warm Copied link .* 1$/ })).toBeVisible();

  await me.goto("/p/winter-warm"); await me.getByLabel("Olive").check(); await me.getByText("Khaddar", { exact: true }).click(); await expect(me.getByText("Tailor", { exact: true })).toHaveCount(0);
  await me.getByRole("radio", { name: /^Stitched/ }).check(); await me.getByText("M", { exact: true }).click(); await me.getByRole("radio", { name: "Master Rafiq" }).check(); await me.getByLabel("Quantity").fill("2"); await expect(me.locator(".details .total")).toContainText("Rs 20,800");
  await me.getByRole("button", { name: "Add to cart" }).click(); await expect(me.getByText("Added to your cart.")).toBeVisible();
  await me.goto("/p/everyday-plain"); await me.getByText("Lawn", { exact: true }).click(); await me.getByRole("button", { name: "Add to cart" }).click(); await expect(me.getByText("Added to your cart.")).toBeVisible();
  await me.goto("/cart"); await me.getByRole("listitem").filter({ hasText: "Everyday Plain" }).getByRole("button", { name: "Save for later" }).click();
  await expect(me.getByRole("heading", { name: "Saved for later" })).toBeVisible();
  await expect(me.locator(".total")).toContainText("Rs 20,800");
  await me.getByLabel("Quantity of Winter Warm").selectOption("1"); await expect(me.locator(".total")).toContainText("Rs 10,400");
  await me.getByRole("link", { name: "Check out" }).click();
  await expect(me.getByText("Olive, Khaddar, stitched in size M by Master Rafiq")).toBeVisible();
  await me.getByLabel("Address").fill("House 5, Street 9, Cantt"); await me.getByText("JazzCash transfer").click();
  await me.getByRole("button", { name: /Place order/ }).click();
  await expect(me.getByText("Your order is placed")).toBeVisible();
  await expect(me.getByText("Do not send money")).toBeVisible(); // no number yet

  await admin.goto("/admin/settings"); await admin.getByLabel("JazzCash number").fill("0300 7654321"); await admin.getByRole("button", { name: "Save settings" }).click(); await expect(admin.getByText("Saved. The shop is updated.")).toBeVisible();
  await me.reload(); await expect(me.getByText("03007654321")).toBeVisible();
  await me.getByRole("textbox", { name: "Transaction ID" }).fill("123456789012"); await me.getByRole("button", { name: "Send transaction ID" }).click(); await expect(me.getByText("We are checking transaction")).toBeVisible();
  await admin.goto("/admin/orders?show=submitted"); await admin.getByRole("row", { name: /Rabia Test/ }).getByRole("link").click();
  await expect(admin.getByText("Olive, Khaddar, stitched in size M by Master Rafiq")).toBeVisible(); await expect(admin.getByText("1 × Tailoring")).toBeVisible();
  await admin.getByRole("button", { name: "Payment received" }).click(); await expect(admin.locator(".status.good")).toHaveText("Paid");
  await admin.getByRole("button", { name: "Confirm order" }).click(); await expect(admin.getByRole("button", { name: "Mark as shipped" })).toBeVisible();
  await me.reload(); await expect(me.locator(".status.good")).toHaveText("Paid"); await expect(me.getByText("Confirmed", { exact: true })).toBeVisible();

  await admin.goto("/admin?days=30&city=Sialkot");
  await expect(admin.getByRole("row", { name: "Winter Warm 1 1 0 1 1" })).toBeVisible();
  await expect(admin.getByRole("row", { name: "Sialkot Winter Warm 1 1" })).toBeVisible();
  await admin.goto("/admin/customers?q=rabia"); await admin.getByRole("link", { name: "Rabia Test" }).click(); await expect(admin.getByRole("heading", { name: "Browsing history" })).toBeVisible();
  me.on("dialog", (d) => d.accept()); await me.goto("/account/history"); await me.getByRole("button", { name: "Clear all" }).click(); await expect(me.getByText("Items you look at will show here.")).toBeVisible();
});
test("JazzCash online: signed answer pays the order, forged answer does not", async ({ browser, request }) => {
  const me = await customer(browser, "Gateway Test");
  await me.goto("/p/everyday-plain"); await me.getByText("Cotton", { exact: true }).click(); await me.getByRole("button", { name: "Add to cart" }).click(); await expect(me.getByText("Added to your cart.")).toBeVisible();
  await me.goto("/checkout"); await me.getByLabel("Address").fill("House 5, Street 9, Cantt"); await me.getByText("JazzCash online").click(); await me.getByRole("button", { name: /Place order/ }).click(); await me.waitForURL(/orders\/RY/);
  const orderUrl = me.url().split("?")[0];
  // Going back to the payment: to a transfer, and to JazzCash online again
  const change = async (to: string) => { await me.getByText("Choose another way to pay", { exact: true }).click(); await me.getByRole("radio", { name: to }).check(); await me.getByRole("button", { name: "Change payment" }).click(); await expect(me.getByText(`You now pay with: ${to}.`)).toBeVisible(); };
  await change("JazzCash transfer"); await expect(me.getByRole("button", { name: "Pay with JazzCash" })).toHaveCount(0); await me.goto(`${orderUrl}?pay=failed`);
  await expect(me.getByRole("radio", { name: "Cash on delivery" })).toBeVisible(); await me.getByText("Choose another way to pay", { exact: true }).click(); await change("JazzCash online");
  let sent = ""; await me.route("https://sandbox.jazzcash.com.pk/**", (r) => { sent = r.request().postData() ?? ""; return r.fulfill({ body: "stub" }); });
  await me.getByRole("button", { name: "Pay with JazzCash" }).click(); await me.waitForURL("https://sandbox.jazzcash.com.pk/**");
  const f = Object.fromEntries(new URLSearchParams(sent)); expect(f.pp_Amount).toBe("484000"); expect(f.pp_ReturnURL).toBe("http://localhost:3100/api/payments/jazzcash");
  const a: Record<string, string> = { pp_Amount: f.pp_Amount, pp_MerchantID: f.pp_MerchantID, pp_ResponseCode: "000", pp_TxnRefNo: f.pp_TxnRefNo };
  const hash = createHmac("sha256", "e2e-salt").update(["e2e-salt", a.pp_Amount, a.pp_MerchantID, a.pp_ResponseCode, a.pp_TxnRefNo].join("&")).digest("hex");
  expect((await request.post("/api/payments/jazzcash", { form: { ...a, pp_SecureHash: "0".repeat(64) }, maxRedirects: 0 })).status()).toBe(400);
  await me.goto(orderUrl); await expect(me.getByText("Not paid")).toBeVisible(); const late = await me.context().newPage(); await late.goto(orderUrl); await late.getByText("Choose another way to pay", { exact: true }).click();
  expect((await request.post("/api/payments/jazzcash", { form: { ...a, pp_SecureHash: hash }, maxRedirects: 0 })).status()).toBe(303);
  await me.reload(); await expect(me.locator(".status.good")).toHaveText("Paid"); await expect(me.getByText("Choose another way to pay", { exact: true })).toHaveCount(0);
  await late.getByRole("button", { name: "Change payment" }).click(); await expect(late.getByText("can no longer be changed")).toBeVisible(); // a page left open cannot undo a payment
});
test("buy now goes to the checkout, and does not add the item twice", async ({ browser }) => {
  const me = await customer(browser, "Quick Buyer"), choose = async (button: string) => { await me.goto("/p/everyday-plain"); await me.getByText("Cotton", { exact: true }).click(); await me.getByRole("button", { name: button }).click(); };
  await choose("Buy now"); await me.waitForURL("**/checkout"); await expect(me.locator(".sum")).toContainText("1 × Everyday Plain");
  await choose("Add to cart"); await expect(me.getByText("Added to your cart.")).toBeVisible(); await me.getByRole("button", { name: "Buy now" }).click(); await me.waitForURL("**/checkout"); await expect(me.locator(".sum")).toContainText("2 × Everyday Plain");
  await me.getByLabel("Address").fill("House 5, Street 9, Cantt"); await me.getByRole("button", { name: /Place order/ }).click(); await expect(me.getByText("Your order is placed")).toBeVisible();
});
test("the admin changes the tailors, and turns stitching off and on", async ({ browser }) => {
  const admin = await team(browser), me = await customer(browser, "Stitch Off"), toggle = admin.getByRole("switch", { name: "Offer stitching in the shop" }), save = async (text: string) => { await admin.getByRole("button", { name: "Save tailors" }).click(); await expect(admin.getByText(text)).toBeVisible(); };
  await admin.goto("/admin/tailors"); await expect(toggle).toBeChecked(); await expect(admin.getByLabel("Name", { exact: true })).toHaveCount(3);
  await admin.getByLabel("Normal stitching price").fill("2600"); await admin.getByLabel("Own price in rupees").first().fill("4000"); await admin.getByLabel("Details for customers").first().fill("Ready in 5 days"); await admin.getByRole("button", { name: "Remove tailor 3" }).click();
  await admin.getByRole("button", { name: "Add a tailor" }).click(); await admin.getByLabel("Name", { exact: true }).last().fill("Master Aslam"); await save("Two tailors have the same name."); await admin.getByLabel("Name", { exact: true }).last().fill("Master Bashir"); await save("Stitching is on in the shop.");
  await me.goto("/p/winter-warm"); await expect(me.getByText("+ from Rs 2,600")).toBeVisible(); await me.getByLabel("Olive").check(); await me.getByText("Khaddar", { exact: true }).click(); await me.getByRole("radio", { name: /^Stitched/ }).check(); await me.getByText("M", { exact: true }).click();
  await expect(me.getByText("Ready in 5 days")).toBeVisible(); await me.getByRole("radio", { name: /Master Bashir/ }).check(); await expect(me.locator(".details .sum")).toContainText("Rs 2,600"); await me.getByRole("radio", { name: /Master Aslam/ }).check(); await expect(me.locator(".details .sum")).toContainText("Rs 4,000");
  await me.getByRole("button", { name: "Add to cart" }).click(); await expect(me.getByText("Added to your cart")).toBeVisible(); await me.goto("/cart"); await expect(me.getByText("Tailoring Rs 4,000")).toBeVisible();
  await toggle.uncheck(); await save("Stitching is off in the shop."); await admin.reload(); await expect(toggle).not.toBeChecked(); await expect(admin.getByLabel("Name", { exact: true })).toHaveCount(3);
  await me.reload(); await expect(me.getByText("Not sold this way any more")).toBeVisible(); await expect(me.getByRole("link", { name: "Check out" })).toHaveCount(0);
  for (const path of ["/p/winter-warm", "/", "/unstitched-suits", "/sargodha-store", "/policies/returns", "/policies/shipping"]) { await me.goto(path); expect((await me.locator("body").innerText()).replace(/Sample review.*/g, "")).not.toMatch(/tailor|(?<!un)stitched(?! (suit|cloth|cotton|khaddar))|stitching/i); }
  await toggle.check(); await save("Stitching is on in the shop."); await me.goto("/p/winter-warm"); await expect(me.getByRole("radio", { name: /^Stitched/ })).toBeVisible();
});
