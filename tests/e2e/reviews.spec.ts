import { expect, test } from "@playwright/test";
import { customer, team } from "./help";
test("only a customer who received an item can review it, and it is public after staff approve it", async ({ browser, page }) => {
  const staff = await team(browser, "STAFF"), me = await customer(browser, "Rida Review"); staff.on("dialog", (d) => d.accept());
  await me.goto("/p/everyday-plain"); await expect(me.getByText("Write a review")).toHaveCount(0);
  await me.getByText("Cotton", { exact: true }).click(); await me.getByRole("button", { name: "Buy now" }).click(); await me.waitForURL("**/checkout"); await me.getByLabel("Full address").fill("House 5, Street 9, Cantt"); await me.getByRole("button", { name: /Place order/ }).click(); await expect(me.getByText("Our salesman will contact you")).toBeVisible();
  const order = me.url(), number = order.match(/RY-\w+/)![0]; await staff.goto("/staff/orders?show=pending"); await staff.getByRole("link", { name: number }).click();
  await staff.getByLabel("I contacted the customer").check(); await staff.getByRole("button", { name: "Confirm order" }).click(); await staff.getByLabel("Courier").fill("TCS"); await staff.getByLabel("Tracking number").fill("TCS-1"); await staff.getByRole("button", { name: "Mark as shipped" }).click();
  await expect(staff.getByRole("button", { name: "Save tracking" })).toBeVisible(); await me.goto("/p/everyday-plain"); await expect(me.getByText("Write a review")).toHaveCount(0);
  await staff.getByRole("button", { name: "Mark as delivered" }).click(); await expect(staff.getByText("Delivered", { exact: true }).first()).toBeVisible();

  await me.goto(order); await me.getByRole("link", { name: "Write a review" }).first().click(); await me.getByRole("radio", { name: "4 stars" }).check();
  const words = "Achi cloth <img src=x onerror=window.hacked=1>"; await me.getByLabel("Your review").fill(words); const item = me.locator("#review input[name=productId]"), id = await item.inputValue();
  await item.evaluate((e: HTMLInputElement) => { e.value = String(Number(e.value) + 1); }); await me.getByRole("button", { name: "Send review" }).click(); await expect(me.getByText("after it has been delivered to you")).toBeVisible();
  await item.evaluate((e: HTMLInputElement, x) => { e.value = x; }, id); await me.getByRole("radio", { name: "4 stars" }).check(); await me.getByLabel("Your review").fill(words); await me.getByRole("button", { name: "Send review" }).click(); await expect(me.getByText("waiting to be checked")).toBeVisible();
  await page.goto("/p/everyday-plain"); await expect(page.getByText("Achi cloth")).toHaveCount(0); await page.goto("/"); await expect(page.getByText("Achi cloth")).toHaveCount(0);

  await staff.goto("/admin/reviews"); const row = staff.getByRole("listitem").filter({ hasText: "Achi cloth" }); await row.getByRole("button", { name: "Approve" }).click(); await expect(row.getByText("Shown", { exact: true })).toBeVisible();
  await page.goto("/p/everyday-plain"); await expect(page.locator("#reviews").getByText(words)).toBeVisible(); expect(await page.evaluate(() => (window as never as { hacked?: number }).hacked)).toBeUndefined();
  await page.goto("/"); await expect(page.locator("ul.sr").getByText(words)).toHaveCount(1);
  await me.reload(); await me.locator("#review summary").click(); await me.getByLabel("Your review").fill("Changed words here"); await me.getByRole("button", { name: "Save changes" }).click(); await expect(me.getByText("waiting to be checked")).toBeVisible(); await page.goto("/p/everyday-plain"); await expect(page.getByText("Changed words")).toHaveCount(0);
  await staff.goto("/admin/reviews"); await staff.getByRole("listitem").filter({ hasText: "Changed words" }).getByRole("button", { name: "Delete" }).click(); await expect(staff.getByText("Changed words")).toHaveCount(0);
});
test("the wall of reviews moves, settles on one review and opens its item", async ({ browser }) => {
  const c = await browser.newContext({ baseURL: "http://localhost:3100", viewport: { width: 1280, height: 800 }, reducedMotion: "no-preference" }); await c.addCookies([{ name: "intro", value: "1", url: "http://localhost:3100" }]); const p = await c.newPage(), bad: string[] = []; p.on("console", (m) => { if (m.type() === "error") bad.push(m.text()); }); p.on("pageerror", (e) => bad.push(e.message));
  await p.goto("/"); const wall = p.locator(".wall"); await wall.scrollIntoViewIfNeeded(); await expect(p.locator(".wall[data-ready]")).toBeVisible(); await p.waitForTimeout(600); await wall.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
  const open = () => wall.getAttribute("data-open"), still = () => expect(p.locator(".wall[data-moving]")).toHaveCount(0), b = (await wall.boundingBox())!, x = b.x + b.width / 2, y = b.y + b.height / 2, first = await open();
  // a slow drag in tiny steps is not a tap
  await p.mouse.move(x, y); await p.mouse.down(); for (let i = 1; i <= 60; i++) await p.mouse.move(x - i * 5, y); await p.mouse.up(); await still(); expect(new URL(p.url()).pathname).toBe("/"); expect(await open()).not.toBe(first);
  const second = await open(); await wall.focus(); await p.keyboard.press("ArrowRight"); await still(); expect(await open()).not.toBe(second);
  const at = await p.evaluate(() => scrollY); await p.mouse.move(x, y); await p.mouse.wheel(0, -200); await expect.poll(() => p.evaluate(() => scrollY)).toBeLessThan(at);
  await wall.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await p.waitForTimeout(400); await p.mouse.click(x, y); await p.waitForURL("**/p/*"); expect(bad).toEqual([]);
});
test("on a phone a finger on the oval moves the reviews up and down, and outside it scrolls the page", async ({ browser }) => {
  const c = await browser.newContext({ baseURL: "http://localhost:3100", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "no-preference" }); await c.addCookies([{ name: "intro", value: "1", url: "http://localhost:3100" }]); const p = await c.newPage(), touch = await c.newCDPSession(p);
  await p.goto("/"); const wall = p.locator(".wall"); await wall.scrollIntoViewIfNeeded(); await expect(p.locator(".wall[data-ready]")).toBeVisible(); await p.waitForTimeout(600); await wall.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await p.waitForTimeout(300);
  const b = (await wall.boundingBox())!, top = () => p.evaluate(() => scrollY), open = () => wall.getAttribute("data-open"), still = () => expect(p.locator(".wall[data-moving]")).toHaveCount(0);
  const swipe = async (x: number, y: number, by: number) => { const send = (type: "touchStart" | "touchMove" | "touchEnd", at?: number) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: at === undefined ? [] : [{ x, y: at }] }); await send("touchStart", y); for (let i = 1; i <= 15; i++) { await send("touchMove", y + (by * i) / 15); await p.waitForTimeout(16); } await send("touchEnd"); await p.waitForTimeout(300); };
  for (const by of [-190, 190]) { const at = await top(), was = await open(); await swipe(b.x + b.width / 2, b.y + b.height / 2, by); await still(); expect(await open()).not.toBe(was); expect(await top()).toBe(at); }
  const was = await open(); for (const [x, y, by] of [[b.width / 2, 30, 150], [12, b.height * 0.24, -150]]) { const at = await top(); await swipe(b.x + x, b.y + y, by); expect(Math.abs((await top()) - at)).toBeGreaterThan(60); await wall.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" })); await p.waitForTimeout(300); } expect(await open()).toBe(was);
});
