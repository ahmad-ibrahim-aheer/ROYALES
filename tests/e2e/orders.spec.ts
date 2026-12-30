import { expect, test } from "@playwright/test";
import { customer, env, login, team } from "./help";
test("staff confirm an order after contacting the customer, ship it, and anyone with the number can track it", async ({ browser }) => {
  const admin = await team(browser), staff = await team(browser, "STAFF"), me = await customer(browser, "Sana Order");
  await admin.goto("/admin/settings"); await expect(admin.getByText("Add GMAIL_USER")).toBeVisible(); await admin.getByLabel("Name on the bank account").fill("Royale Shop"); await admin.getByLabel("Bank account number or IBAN").fill("pk36 scbl 0000 0011 2345 6702"); await admin.getByRole("button", { name: "Save settings" }).click(); await expect(admin.getByText("Saved. The shop is updated.")).toBeVisible();
  await me.goto("/p/everyday-plain"); await expect(me.getByText("In stock", { exact: true })).toBeVisible(); await expect(me.getByText("The real colour can look")).toBeVisible(); await expect(me.getByRole("link", { name: "Order on WhatsApp" })).toHaveAttribute("href", /wa\.me\/923086772082\?text=Hello.*everyday-plain/); await expect(me.getByRole("heading", { name: "Related products" })).toBeVisible();
  await me.getByText("Cotton", { exact: true }).click(); await me.getByRole("button", { name: "Buy now" }).click(); await me.waitForURL("**/checkout");
  await expect(me.getByLabel("Email")).toHaveValue("sanaorder@example.com"); await me.getByLabel("Full address").fill("House 5, Street 9, Cantt"); await me.getByText("Bank transfer", { exact: true }).click(); await me.getByRole("button", { name: /Place order/ }).click();
  await expect(me.getByText("Our salesman will contact you on 03001234567")).toBeVisible(); await expect(me.getByText("PK36SCBL0000001123456702")).toBeVisible(); const number = me.url().match(/RY-\w+/)![0];
  await me.getByText("Choose another way to pay", { exact: true }).click(); await me.getByRole("radio", { name: "Cash on delivery" }).check(); await me.getByRole("button", { name: "Change payment" }).click(); await expect(me.getByText("You now pay with: Cash on delivery.")).toBeVisible();

  await staff.goto("/staff/orders?show=pending"); await staff.getByRole("link", { name: number }).click(); await expect(staff.getByText("sanaorder@example.com")).toBeVisible(); await expect(staff.getByRole("link", { name: "Message on WhatsApp" })).toHaveAttribute("href", new RegExp(`wa\\.me/923001234567\\?text=.*${number}`));
  await expect(staff.getByText("Nobody is handling this customer yet.")).toBeVisible();
  await staff.getByRole("button", { name: "Confirm order" }).click(); await expect(staff.getByRole("button", { name: "Mark as shipped" })).toHaveCount(0); // the box is not ticked
  await staff.getByLabel("I contacted the customer").check(); await staff.getByRole("button", { name: "Confirm order" }).click(); await staff.getByLabel("Courier").fill("TCS"); await staff.getByLabel("Tracking number").fill("TCS-778"); await staff.getByRole("button", { name: "Mark as shipped" }).click(); await expect(staff.getByRole("button", { name: "Save tracking" })).toBeVisible();
  await expect(staff.getByText("You are handling this customer")).toBeVisible();
  await admin.goto("/admin/orders"); await expect(admin.getByRole("row", { name: new RegExp(number) }).getByText("Blog Writer")).toBeVisible(); await admin.getByRole("link", { name: number }).click(); await expect(admin.getByText("Blog Writer is handling this customer")).toBeVisible();
  admin.once("dialog", (d) => d.accept()); await admin.getByRole("button", { name: "Take over" }).click(); await expect(admin.getByText("You are handling this customer")).toBeVisible(); await staff.reload(); await expect(staff.getByText("is handling this customer")).toBeVisible(); await expect(staff.getByText("You are handling")).toHaveCount(0);
  await staff.goto("/staff/orders"); await expect(staff.getByRole("columnheader", { name: "Handled by" })).toBeVisible(); await expect(staff.getByRole("columnheader", { name: "Total" })).toHaveCount(0);
  await admin.goto("/admin/activity"); await expect(admin.getByText(`Order ${number}: Pending to Confirmed`)).toBeVisible();

  const visitor = await (await browser.newContext()).newPage(); await visitor.goto(`/track?order=${number}`); await visitor.getByLabel("Mobile number").fill("0300 9999999"); await visitor.getByRole("button", { name: "Track order" }).click(); await expect(visitor.getByText("We did not find this order")).toBeVisible();
  await visitor.getByLabel("Order number").fill(number.toLowerCase()); await visitor.getByLabel("Mobile number").fill("0300 1234567"); await visitor.getByRole("button", { name: "Track order" }).click(); await expect(visitor.getByText("TCS-778")).toBeVisible(); await expect(visitor.locator("main")).not.toContainText("Sana"); expect(visitor.url()).not.toContain("1234567");
  await me.goto(`/staff/orders`); await expect(me).toHaveURL(/staff\/login/);
});
test("a colour can be typed or picked in the search", async ({ page }) => {
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 800 }); await page.goto("/shop"); const box = page.getByLabel("Search items"); await box.click(); const panel = page.locator(".find"); await expect(panel).toBeVisible();
    const b = (await panel.boundingBox())!; expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(width);
    await panel.getByRole("link", { name: "Blue" }).click(); await expect(page).toHaveURL(/colour=blue/); await expect(panel).toHaveCount(0); expect(await page.locator(".card").count()).toBeGreaterThan(0);
    await box.click(); await panel.getByLabel("Colour").fill("maroon"); await panel.getByRole("button", { name: "Show items" }).click(); await expect(page.getByRole("link", { name: "Remove colour maroon" })).toBeVisible(); await expect(page.locator(".card .window").first()).toHaveCSS("background-color", "rgb(110, 31, 42)");
    await page.getByRole("link", { name: "Remove colour maroon" }).click(); await expect(page).toHaveURL(/\/shop$/); await box.click(); await page.keyboard.press("Escape"); await expect(panel).toHaveCount(0);
  }
});
test("policies are linked in the shop, the profile and the team settings", async ({ page, request }) => {
  await page.goto("/shop"); await page.locator("footer").getByRole("link", { name: "Returns and exchange" }).click(); await expect(page.getByRole("heading", { level: 1, name: "Returns and exchange" })).toBeVisible();
  for (const x of ["shipping", "returns", "privacy", "terms"]) expect((await request.get(`/policies/${x}`)).status()).toBe(200); expect((await request.get("/policies/none")).status()).toBe(404);
  await page.goto("/login"); await login(page, env.SEED_CUSTOMER_EMAIL, env.SEED_CUSTOMER_PASSWORD); await page.waitForURL("**/account"); await page.goto("/account/profile"); await expect(page.getByRole("navigation", { name: "Privacy and policies" }).getByRole("link")).toHaveCount(4);
});
test("counting is off until its IDs are set, then counts pages and items, and not for visitors who object", async ({ browser }) => {
  const visit = async (init?: () => void) => { const c = await browser.newContext(), asked: string[] = []; if (init) await c.addInitScript(init); await c.route(/googletagmanager|facebook/, (r) => { asked.push(r.request().url()); return r.fulfill({ contentType: "text/javascript", body: "" }); }); const p = await c.newPage(); await p.goto("/p/everyday-plain"); await p.waitForTimeout(4000); return { asked, sent: await p.evaluate(() => ((window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? []).map((x) => String(x[1]))) }; };
  expect((await visit()).asked).toEqual([]);
  const admin = await team(browser); await admin.goto("/admin/settings"); await admin.getByLabel("Google Analytics ID").fill("G-TEST12345"); await admin.getByLabel("Meta Pixel ID").fill("1234567890"); await admin.getByRole("button", { name: "Save settings" }).click(); await expect(admin.getByText("Saved. The shop is updated.")).toBeVisible();
  const on = await visit(); expect(on.asked).toHaveLength(2); expect(on.sent).toContain("page_view"); expect(on.sent).toContain("view_item");
  expect((await visit(() => Object.defineProperty(navigator, "globalPrivacyControl", { value: true }))).asked).toEqual([]);
  await admin.getByLabel("Google Analytics ID").fill(""); await admin.getByLabel("Meta Pixel ID").fill(""); await admin.getByRole("button", { name: "Save settings" }).click(); await expect(admin.getByText("Saved. The shop is updated.")).toBeVisible();
});
test("photos come in small sizes for phones", async ({ browser, request }) => {
  const admin = await team(browser); await admin.goto("/admin/products"); await admin.getByRole("link", { name: "Summer" }).or(admin.locator("tbody a")).first().click(); await admin.getByLabel("New photo").setInputFiles("public/looks/masjid.webp"); await admin.getByRole("button", { name: "Add photo" }).click(); await expect(admin.getByText("Photo added.")).toBeVisible();
  const src = (await admin.locator(".photos img").first().getAttribute("src"))!, size = async (x: string) => { const r = await request.get(src + x); expect(r.headers()["content-type"]).toBe("image/webp"); return (await r.body()).length; }, full = await size("");
  expect(await size("?w=480")).toBeLessThan(full); expect(await size("?w=481")).toBe(full);
  admin.on("dialog", (d) => d.accept()); await admin.locator(".photos li").first().getByRole("button", { name: "Remove" }).click(); await expect(admin.locator(".photos li")).toHaveCount(0);
});
