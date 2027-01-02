import { expect, test } from "@playwright/test";
import { totpCode } from "../../src/lib/crypto";
import { customer, env, login, team } from "./help";
test("staff do not reach revenue, categories, the team or settings", async ({ browser }) => {
  const staff = await team(browser, "STAFF");
  for (const u of ["/admin", "/admin/orders", "/admin/categories", "/admin/staff", "/admin/activity", "/admin/settings", "/admin/tailors"]) { await staff.goto(u); await expect(staff).toHaveURL(/\/staff\/orders$/); }
});
test("staff add items and sales, but cannot use admin actions by changing a request", async ({ browser }) => {
  const staff = await team(browser, "STAFF"), admin = await team(browser), me = await customer(browser, "Helped Person"); staff.on("dialog", (d) => d.accept());
  await staff.goto("/admin/products"); await expect(staff.getByRole("link", { name: "Categories" })).toHaveCount(0); await staff.getByText("Add a product").click(); await staff.getByLabel("Name", { exact: true }).fill("Staff Cloth"); await staff.getByLabel("Price in rupees").fill("900"); await staff.getByLabel("Stock", { exact: true }).fill("2"); await staff.getByLabel("Category").selectOption({ index: 1 }); await staff.getByLabel("This is unstitched cloth").uncheck(); await staff.getByRole("button", { name: "Add product" }).click(); await expect(staff.getByText("Product added.")).toBeVisible();
  await staff.getByRole("link", { name: "Staff Cloth" }).click(); await expect(staff.getByText("Likes by area")).toHaveCount(0); await staff.getByRole("button", { name: "Delete product" }).click(); await staff.waitForURL("**/admin/products"); await expect(staff.getByRole("link", { name: "Staff Cloth" })).toHaveCount(0);
  await staff.goto("/admin/sales"); await staff.getByLabel("Name").fill("Staff sale"); await staff.getByLabel("Discount in percent").fill("1"); await staff.getByRole("button", { name: "Add sale" }).click(); await expect(staff.getByText("Sale added.")).toBeVisible(); await staff.getByRole("row", { name: /Staff sale/ }).getByRole("button", { name: "Delete" }).click(); await expect(staff.getByRole("row", { name: /Staff sale/ })).toHaveCount(0);
  await staff.goto("/admin/customers?q=helped"); await expect(staff.getByText("Order value")).toHaveCount(0); await staff.getByRole("link", { name: "Helped Person" }).click(); await staff.getByRole("button", { name: "I will handle this customer" }).click(); await expect(staff.getByText("You are handling this customer")).toBeVisible();
  // putting the number of a team account into the form does not reach that account
  await admin.goto("/admin/staff"); const other = await admin.getByRole("listitem").filter({ hasText: "Shop Staff" }).locator('input[name="id"]').first().inputValue(), reset = staff.locator("form", { has: staff.getByRole("button", { name: "Make password reset link" }) });
  await reset.locator('input[name="id"]').evaluate((i: HTMLInputElement, v) => { i.value = v; }, other); await reset.getByRole("button").click(); await expect(staff.getByText("Account not found.")).toBeVisible();
  await staff.reload(); const block = staff.locator("form", { has: staff.getByRole("button", { name: "Block", exact: true }) }); await block.locator('input[name="id"]').evaluate((i: HTMLInputElement, v) => { i.value = v; }, other); // its own account is refused in another way
  await block.getByRole("button").click(); await expect(staff.getByText(/Account not found|cannot block your own/)).toBeVisible();
  await admin.goto("/admin/categories"); const add = admin.locator("section").first(); await add.getByLabel("Name").fill("Staff One"); const waiting = admin.waitForRequest((r) => r.method() === "POST" && !!r.headers()["next-action"]); await add.getByRole("button").click(); const req = await waiting, h = req.headers();
  const r = await staff.request.post("/admin/categories", { headers: { "next-action": h["next-action"], "content-type": h["content-type"], accept: h.accept, origin: "http://localhost:3100" }, data: req.postDataBuffer()!.toString().replace("Staff One", "Staff Two") }); expect(await r.text()).toContain("do not have access");
  await admin.reload(); await expect(admin.getByRole("heading", { name: "Staff Two" })).toHaveCount(0); admin.on("dialog", (d) => d.accept()); await admin.locator("section", { has: admin.getByRole("heading", { name: "Staff One" }) }).getByRole("button", { name: "Delete" }).click(); await expect(admin.getByRole("heading", { name: "Staff One" })).toHaveCount(0);
  await me.goto("/admin/products"); await expect(me).toHaveURL(/staff\/login$/);
});
test("customers cannot open panels or replay an admin action", async ({ browser }) => {
  const me = await customer(browser, "Curious Person"), admin = await team(browser);
  for (const u of ["/admin", "/staff", "/admin/orders"]) { await me.goto(u); await expect(me).toHaveURL(/staff\/login$/); }
  await admin.goto("/admin/categories"); const add = admin.locator("section").first(); await add.getByLabel("Name").fill("Replay One");
  const waiting = admin.waitForRequest((r) => r.method() === "POST" && !!r.headers()["next-action"]); await add.getByRole("button").click(); const req = await waiting; await expect(admin.getByText("Category added.")).toBeVisible();
  const h = req.headers(), send = (origin: string) => me.request.post("/admin/categories", { headers: { "next-action": h["next-action"], "content-type": h["content-type"], accept: h.accept, origin }, data: req.postDataBuffer()!.toString().replace("Replay One", "Replay Two") });
  const r = await send("http://localhost:3100"); expect(await r.text()).toContain("do not have access");
  const cross = await send("https://evil.example"); expect(cross.status()).toBeGreaterThanOrEqual(400);
  await admin.reload(); await expect(admin.getByRole("heading", { name: "Replay Two" })).toHaveCount(0);
});
test("every account can use both login pages, tries are limited, and nobody is sent to other sites", async ({ browser, page }) => {
  await page.goto("/login?next=https://evil.example"); await login(page, env.SEED_ADMIN_EMAIL, env.SEED_ADMIN_PASSWORD); await expect(page).toHaveURL("http://localhost:3100/admin"); await page.context().clearCookies();
  await page.goto("/login"); await login(page, env.SEED_STAFF_EMAIL, env.SEED_STAFF_PASSWORD); await expect(page).toHaveURL("http://localhost:3100/staff/orders"); await page.context().clearCookies();
  await page.goto("/login"); await login(page, env.SEED_ADMIN_EMAIL, "wrong-password"); await expect(page.getByText("email or password is not right")).toBeVisible();
  await page.goto("/staff/login"); await login(page, env.SEED_CUSTOMER_EMAIL, env.SEED_CUSTOMER_PASSWORD); await expect(page).toHaveURL("http://localhost:3100/account"); await page.context().clearCookies();
  await page.goto("/login?next=//evil.example"); await login(page, env.SEED_CUSTOMER_EMAIL, env.SEED_CUSTOMER_PASSWORD); await expect(page).toHaveURL("http://localhost:3100/account");
  const cookie = (await page.context().cookies()).find((c) => c.name === "__Host-royale")!; expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
  const other = await (await browser.newContext()).newPage(); await other.goto("/login");
  for (let i = 0; i < 9; i++) { await login(other, "nobody@example.com", "wrong-password"); await expect(other.getByRole("alert").filter({ hasText: i < 8 ? "not right" : "Too many tries" })).toBeVisible(); await other.waitForTimeout(150); }
});
test("reset link, blocking and two-step login", async ({ browser, page }) => {
  const admin = await team(browser); admin.on("dialog", (d) => d.accept());
  await admin.goto("/admin/staff"); await admin.getByLabel("Name").fill("Second Writer"); await admin.getByLabel("Email").fill("second@royale.test"); await admin.getByLabel("First password").fill("first-pass-123"); await admin.getByRole("button", { name: "Add to team" }).click(); await expect(admin.getByText("can now log in")).toBeVisible();
  const row = admin.getByRole("listitem").filter({ hasText: "Second Writer" }); await row.getByRole("button", { name: "Make password reset link" }).click();
  const link = await row.locator(".msg strong").innerText();
  await page.goto(link); await page.getByLabel("New password").fill("second-pass-123"); await page.getByRole("button", { name: "Save password" }).click(); await page.waitForURL("**/staff/login?reset=1");
  const again = await (await browser.newContext()).newPage(); await again.goto(link); await again.getByLabel("New password").fill("third-pass-1234"); await again.getByRole("button", { name: "Save password" }).click(); await expect(again.getByText("already used")).toBeVisible();
  await login(page, "second@royale.test", "second-pass-123"); await page.waitForURL("**/staff/orders");
  await page.goto("/staff/security"); const secret = await page.locator('input[name="secret"]').inputValue(); const box = page.locator(".box", { hasText: "Two-step login" });
  await box.getByLabel("Code from the app").fill(totpCode(secret, Math.floor(Date.now() / 30000) - 1)); await box.getByLabel("Current password").fill("second-pass-123"); await box.getByRole("button", { name: "Turn on" }).click(); await expect(page.getByText("You need a code from your app")).toBeVisible();
  await again.goto("/staff/login"); await login(again, "second@royale.test", "second-pass-123"); await expect(again.getByLabel("Code from your authenticator app")).toBeVisible();
  await again.getByLabel("Code from your authenticator app").fill(totpCode(secret, Math.floor(Date.now() / 30000))); await again.getByRole("button", { name: "Log in" }).click(); await again.waitForURL("**/staff/orders");
  await row.getByRole("button", { name: "Block", exact: true }).click(); await expect(row.getByText("Blocked", { exact: true })).toBeVisible(); await again.goto("/staff"); await expect(again).toHaveURL(/staff\/login/);
  await row.getByRole("button", { name: "Remove" }).click(); await expect(row).toHaveCount(0); await expect(admin.getByRole("listitem").filter({ hasText: "You" }).getByRole("button", { name: "Remove" })).toHaveCount(0);
});
test("the admin adds and removes a customer, and the order stays in the records", async ({ browser }) => {
  const admin = await team(browser), staff = await team(browser, "STAFF"), me = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.9.9.9" } })).newPage(); admin.on("dialog", (d) => d.accept());
  const add = async () => { await admin.goto("/admin/customers"); await admin.getByText("Add a customer").click(); await admin.getByLabel("Name", { exact: true }).fill("Added Person"); await admin.getByLabel("Email").fill("added@example.com"); await admin.getByLabel("Mobile number").fill("0300 7654321"); await admin.getByLabel("City", { exact: true }).selectOption("Lahore"); await admin.getByLabel("First password").fill("first-pass-123"); await admin.getByRole("button", { name: "Add customer" }).click(); };
  await add(); await expect(admin.getByText("Added Person can now log in")).toBeVisible(); await add(); await expect(admin.getByText("already has an account")).toBeVisible();
  await me.goto("/p/everyday-plain"); await me.getByText("Cotton", { exact: true }).click(); await me.getByRole("button", { name: "Buy now" }).click(); await me.waitForURL(/login/); await login(me, "added@example.com", "first-pass-123"); await me.waitForURL("**/checkout");
  await me.getByLabel("Address").fill("House 5, Street 9, Cantt"); await me.getByRole("button", { name: /Place order/ }).click(); await me.waitForURL(/orders\/RY/); const number = me.url().match(/RY-\w+/)![0];
  await staff.goto("/admin/customers"); await expect(staff.getByText("Add a customer")).toHaveCount(0); await staff.getByRole("link", { name: "Added Person" }).click(); await expect(staff.getByRole("button", { name: "Block", exact: true })).toBeVisible(); await expect(staff.getByRole("button", { name: "Remove" })).toHaveCount(0);
  const remove = async () => { await admin.goto("/admin/customers?q=added"); await admin.getByRole("link", { name: "Added Person" }).click(); await admin.getByRole("button", { name: "Remove" }).click(); };
  await remove(); await expect(admin.getByText("has an open order")).toBeVisible();
  await admin.goto("/admin/orders"); await admin.getByRole("link", { name: number }).click(); await admin.getByRole("button", { name: "Cancel order" }).click(); await expect(admin.getByText("This order is finished.")).toBeVisible();
  await remove(); await admin.waitForURL("**/admin/customers"); await expect(admin.getByRole("link", { name: "Added Person" })).toHaveCount(0);
  await admin.goto("/admin/orders"); await admin.getByRole("link", { name: number }).click(); await expect(admin.getByText("The account of this customer was removed.")).toBeVisible(); await expect(admin.getByText("House 5, Street 9, Cantt")).toBeVisible();
  await me.goto("/account"); await expect(me).toHaveURL(/login/);
});
