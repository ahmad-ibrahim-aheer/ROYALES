import { expect, test, type Page } from "@playwright/test";
import { env, login, team } from "./help";
async function visit(page: Page, urls: string[]) {
  const bad: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") bad.push(`${page.url()} ${m.text()} ${m.location().url}`); }); page.on("pageerror", (e) => bad.push(`${page.url()} ${e.message}`));
  for (const width of [375, 1280]) { await page.setViewportSize({ width, height: 800 }); for (const u of urls) {
    const r = await page.goto(u); if (r!.status() !== 200) bad.push(`${u} ${r!.status()}`);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 0) bad.push(`${u} is ${over}px too wide at ${width}`);
    const names = await page.locator("button:visible, a:visible").evaluateAll((e) => e.filter((x) => !(x.textContent || "").trim() && !x.getAttribute("aria-label")).length); if (names) bad.push(`${u} has ${names} unnamed controls`);
  } }
  expect(bad).toEqual([]);
}
test("shop and account pages work on phone and desktop", async ({ page }) => {
  await visit(page, ["/", "/shop", "/shop?q=kurta", "/shop?category=suits&sort=low", "/sale", "/p/midnight-suit", "/p/grey-hoodie-set", "/blog", "/blog/how-to-measure-for-a-suit", "/login", "/signup", "/staff/login", "/reset/x"]);
  await page.goto("/login"); await login(page, env.SEED_CUSTOMER_EMAIL, env.SEED_CUSTOMER_PASSWORD); await page.waitForURL("**/account");
  await visit(page, ["/account", "/account/orders", "/account/likes", "/account/history", "/account/shares", "/account/profile", "/cart"]);
});
test("panel pages work on phone and desktop", async ({ browser }) => {
  const p = await team(browser); await visit(p, ["/admin", "/admin?days=365&city=Lahore", "/admin/orders", "/admin/orders/1", "/admin/products", "/admin/products/1", "/admin/categories", "/admin/sales", "/admin/customers", "/admin/staff", "/admin/activity", "/admin/settings", "/staff", "/staff/posts/new", "/staff/posts/1"]);
});
test("theme follows the system and can be changed", async ({ browser }) => {
  const bg = (p: Page) => p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  for (const [scheme, colour] of [["light", "rgb(230, 230, 227)"], ["dark", "rgb(7, 7, 7)"]] as const) { const p = await (await browser.newContext({ colorScheme: scheme })).newPage(); await p.goto("/"); expect(await bg(p)).toBe(colour); }
  const p = await (await browser.newContext({ colorScheme: "light" })).newPage(); await p.goto("/"); await p.getByRole("group", { name: "Theme" }).first().getByRole("radio", { name: "Dark" }).check(); await expect.poll(() => bg(p)).toBe("rgb(7, 7, 7)"); await p.reload(); await expect.poll(() => bg(p)).toBe("rgb(7, 7, 7)");
});
test("a theme chosen before the page is ready is kept", async ({ browser }) => {
  const p = await (await browser.newContext({ colorScheme: "light" })).newPage();
  let open = () => {}; const wait = new Promise<void>((ok) => { open = ok; }); await p.route("**/_next/static/**/*.js*", async (r) => { await wait; await r.continue(); });
  await p.goto("/shop", { waitUntil: "commit" }); await p.getByRole("group", { name: "Theme" }).first().getByRole("radio", { name: "Dark" }).check(); open();
  await expect.poll(() => p.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
});
test("security headers are set and no stylesheet uses a gradient", async ({ request }) => {
  const r = await request.get("/"), h = r.headers(); expect(h["content-security-policy"]).toMatch(/script-src 'self' 'nonce-.+' 'strict-dynamic';/); expect(h["x-frame-options"]).toBe("DENY"); expect(h["x-content-type-options"]).toBe("nosniff"); expect(h["x-powered-by"]).toBeUndefined();
  for (const [, css] of (await r.text()).matchAll(/href="([^"]+\.css[^"]*)"/g)) expect(await (await request.get(css)).text()).not.toContain("gradient");
});
test("the pill in a bar can be slid to another item", async ({ page }) => {
  await page.goto("/shop"); const bar = page.locator(".liq.filters").first(); await expect(bar).toHaveAttribute("data-pill", "");
  const a = (await bar.getByRole("link", { name: "All" }).boundingBox())!, b = (await bar.getByRole("link", { name: "Eastern wear" }).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 }); await expect(bar).toHaveAttribute("data-held", ""); await page.mouse.up();
  await expect(page).toHaveURL(/category=eastern-wear/); await expect(page.getByRole("heading", { name: "Eastern wear" })).toBeVisible();
});
test("the login page keeps the masjid as it was last seen", async ({ page }) => {
  await page.goto("/"); await expect(page.locator(".masjid[data-ready]")).toHaveCount(1); await page.evaluate(() => scrollTo(0, innerHeight * 1.95)); await expect(page.locator(".hero[data-time=night]")).toHaveCount(1);
  await page.getByRole("link", { name: "Log in" }).first().click(); await page.waitForURL("**/login"); await expect(page.locator(".gate-bg img")).toHaveAttribute("src", /^data:image\/jpeg/);
});
test("a box opens the item on the whole screen, and the masjid is there for everyone", async ({ page }) => {
  await page.goto("/"); await expect(page.locator(".masjid")).toHaveCount(1); await expect(page.getByRole("link", { name: "Suits" })).toBeVisible();
  await page.getByRole("link", { name: "Midnight Suit" }).click(); await expect(page.getByRole("heading", { name: "Midnight Suit" })).toBeVisible();
  const cloth = (await page.locator(".silk").boundingBox())!, view = page.viewportSize()!; expect([cloth.width, cloth.height]).toEqual([view.width, view.height]);
  await page.goto("/login"); await login(page, env.SEED_CUSTOMER_EMAIL, env.SEED_CUSTOMER_PASSWORD); await page.waitForURL("**/account");
  await page.goto("/"); await expect(page.locator(".masjid")).toHaveCount(1); await expect(page.getByRole("heading", { name: /^Welcome back/ })).toBeVisible();
});
