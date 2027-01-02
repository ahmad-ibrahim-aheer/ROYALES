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
  await visit(page, ["/", "/shop", "/shop?q=silk", "/shop?category=festive-cloth&sort=low", "/sale", "/p/festive-shine", "/p/everyday-plain", "/shop?colour=blue", "/track", "/policies/privacy", "/policies/returns", "/sargodha-store", "/unstitched-suits", "/wash-and-wear", "/cotton-suits?sort=low", "/cart", "/login", "/signup", "/staff/login", "/reset/x"]);
  await page.goto("/login"); await login(page, env.SEED_CUSTOMER_EMAIL, env.SEED_CUSTOMER_PASSWORD); await page.waitForURL("**/account");
  await visit(page, ["/account", "/account/orders", "/account/likes", "/account/history", "/account/shares", "/account/profile", "/cart"]);
});
test("panel pages work on phone and desktop", async ({ browser }) => {
  const p = await team(browser); await visit(p, ["/admin", "/admin/tailors", "/admin?days=365&city=Lahore", "/admin/orders", "/admin/orders/1", "/admin/products", "/admin/products/1", "/admin/categories", "/admin/sales", "/admin/customers", "/admin/staff", "/admin/activity", "/admin/settings", "/staff", "/staff/orders", "/staff/orders/1", "/staff/security", "/admin/reviews"]);
  // a long email is cut short and does not stretch the account box
  expect(await p.evaluate(() => { const box = document.querySelector(".me")!; document.querySelector(".who p:last-child")!.textContent = "a-very-long-name-of-somebody@example.com"; return box.scrollWidth - box.clientWidth; })).toBe(0);
  await visit(await team(browser, "STAFF"), ["/staff", "/staff/orders", "/staff/orders/1", "/admin/products", "/admin/products/1", "/admin/sales", "/admin/customers"]);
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
test("search engines get titles, one address per page, product facts and a sitemap", async ({ page, request }) => {
  const canonical = () => page.locator("link[rel=canonical]").getAttribute("href"), base = "http://localhost:3100", facts = async () => (await page.locator("script[type='application/ld+json']").allTextContents()).map((x) => JSON.parse(x));
  await page.goto("/"); await expect(page).toHaveTitle("Royale | Unstitched suits and shalwar qameez for men"); await expect(page.locator("meta[name=google-site-verification]")).toHaveCount(1); expect((await facts())[0]["@graph"][0].alternateName).toContain("The Royales");
  await page.goto("/shop?category=winter-cloth&sort=low"); await expect(page).toHaveTitle("Winter cloth for men in Pakistan | Royale"); expect(await canonical()).toBe(`${base}/shop?category=winter-cloth`);
  await page.goto("/shop?q=silk"); await expect(page.locator("meta[name=robots]")).toHaveAttribute("content", "noindex");
  await page.goto("/p/everyday-plain?s=abc"); expect(await canonical()).toBe(`${base}/p/everyday-plain`); expect((await facts())[0][0]).toMatchObject({ "@type": "Product", offers: { price: 4590, priceCurrency: "PKR", availability: "https://schema.org/InStock" } });
  const map = await (await request.get("/sitemap.xml")).text(); for (const x of ["/shop?category=winter-cloth", "/p/festive-shine"]) expect(map).toContain(`<loc>${base}${x}</loc>`); expect(map).not.toContain("/admin"); expect(map).not.toContain("/blog"); expect((await request.get("/blog")).status()).toBe(404);
  for (const x of ["/unstitched-suits", "/cotton-suits", "/winter-collection", "/sargodha-store"]) expect(map).toContain(`<loc>${base}${x}</loc>`); expect(map).not.toContain("/wash-and-wear"); // it has no items yet
  await page.goto("/wash-and-wear"); await expect(page.locator("meta[name=robots]")).toHaveAttribute("content", "noindex"); await page.goto("/cotton-suits"); await expect(page.getByRole("link", { name: "Everyday Plain" })).toBeVisible(); await expect(page.getByRole("link", { name: "Winter Warm" })).toHaveCount(0);
  await page.goto("/sargodha-store"); expect((await facts()).flat()[0]).toMatchObject({ "@type": ["ClothingStore", "OnlineStore"], address: { addressLocality: "Sargodha", addressCountry: "PK" } });
  // every public page has one main heading and its own title, description and address
  const titles = new Set<string>(), about = new Set<string>(), paths = [...map.matchAll(/<loc>([^<]+)/g)].map((m) => m[1]);
  for (const url of paths) { await page.goto(url); expect(await page.locator("h1").count(), url).toBe(1); expect(await canonical(), url).toBe(url === `${base}/` ? base : url); titles.add(await page.title()); about.add((await page.locator("meta[name=description]").getAttribute("content"))!); }
  expect(titles.size).toBe(paths.length); expect(about.size).toBe(paths.length);
  expect(await (await request.get("/robots.txt")).text()).toContain(`Sitemap: ${base}/sitemap.xml`);
});
test("the pill in a bar can be slid to another item", async ({ page }) => {
  await page.goto("/shop"); const bar = page.locator(".liq.filters").first(); await expect(bar).toHaveAttribute("data-pill", "");
  const a = (await bar.getByRole("link", { name: "All" }).boundingBox())!, b = (await bar.getByRole("link", { name: "Winter cloth" }).boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 }); await expect(bar).toHaveAttribute("data-held", ""); await page.mouse.up();
  await expect(page).toHaveURL(/category=winter-cloth/); await expect(page.getByRole("heading", { name: "Winter cloth" })).toBeVisible();
});
test("the login page keeps the masjid as it was last seen", async ({ page }) => {
  await page.goto("/"); await expect(page.locator(".masjid[data-ready]")).toHaveCount(1); await page.evaluate(() => scrollTo(0, innerHeight * 1.95)); await expect(page.locator(".hero[data-time=night]")).toHaveCount(1);
  await page.getByRole("link", { name: "Log in" }).first().click(); await page.waitForURL("**/login"); await expect(page.locator(".gate-bg img")).toHaveAttribute("src", /^data:image\/jpeg/);
});
test("a box opens the item, and the masjid is there for everyone", async ({ page }) => {
  await page.goto("/"); await expect(page.locator(".masjid")).toHaveCount(1); await expect(page.getByRole("link", { name: "Festive cloth" })).toBeVisible();
  await page.getByRole("link", { name: "Festive Shine" }).first().click(); await expect(page.getByRole("heading", { name: "Festive Shine" })).toBeVisible();
  await expect(page.locator(".gallery .track .shot")).toHaveCount(4);
  await page.goto("/login"); await login(page, env.SEED_CUSTOMER_EMAIL, env.SEED_CUSTOMER_PASSWORD); await page.waitForURL("**/account");
  await page.goto("/"); await expect(page.locator(".masjid")).toHaveCount(1); await expect(page.getByRole("heading", { name: /^Welcome back/ })).toBeVisible();
});
test("the pictures of an item slide, open close up and take on the colour", async ({ page }) => {
  await page.goto("/p/festive-shine"); const at = page.locator(".thumbs [aria-current]"); await expect(at).toHaveAttribute("aria-label", "Picture 1");
  const next = page.getByRole("button", { name: "Next picture" }); await next.click(); await next.click(); await expect(at).toHaveAttribute("aria-label", "Picture 3");
  await page.getByRole("button", { name: "Picture 4" }).click(); await expect(at).toHaveAttribute("aria-label", "Picture 4"); await next.click(); await expect(at).toHaveAttribute("aria-label", "Picture 1");
  await page.getByRole("button", { name: "Picture before" }).click(); await expect(at).toHaveAttribute("aria-label", "Picture 4");
  await page.getByRole("button", { name: "Look closer" }).click(); const big = page.getByRole("dialog"); await expect(big).toBeVisible(); await big.locator(".shot").click(); await expect(big.locator("[data-big]")).toHaveCount(1); await big.getByRole("button", { name: "Close" }).click(); await expect(big).toBeHidden();
  await page.getByLabel("Maroon").check(); await expect(page.locator(".gallery .window").first()).toHaveCSS("background-color", "rgb(110, 31, 42)");
});
test("the silk view shows one cloth that can be grabbed, and the simple view brings the pictures back", async ({ page }) => {
  await page.goto("/p/festive-shine"); await page.getByRole("button", { name: "Silk view" }).click(); const silk = page.locator(".silk"), hint = page.locator(".hint"); await expect(page.locator(".silk[data-ready]")).toHaveCount(1); await expect(page.getByRole("button", { name: "Next picture" })).toHaveCount(0); await expect(page.locator(".thumbs")).toBeHidden();
  await page.waitForTimeout(700); const flat = await silk.screenshot(), b = (await silk.boundingBox())!; await page.mouse.move(b.x + 150, b.y + 250); await page.mouse.down(); await page.mouse.move(b.x + 320, b.y + 150, { steps: 15 }); await expect(hint).toHaveAttribute("data-gone", "true"); await page.waitForTimeout(500); expect((await silk.screenshot()).equals(flat)).toBe(false); await page.mouse.up();
  await page.getByLabel("Maroon").check(); await expect(silk).toHaveCSS("background-color", "rgb(110, 31, 42)");
  await page.getByRole("button", { name: "Simple view" }).click(); await expect(silk).toHaveCount(0); await expect(page.locator(".thumbs")).toBeVisible();
});
test("WhatsApp opens from the green button and from the bottom of the page", async ({ page }) => {
  await page.goto("/shop"); await expect(page.getByRole("link", { name: "Chat with us on WhatsApp" })).toHaveAttribute("href", "https://wa.me/923086772082"); await expect(page.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", "https://wa.me/923086772082");
});
test.describe("on a phone", () => {
  test.use({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true });
  /** Slides a finger over the screen like a hand does, with real touch events. */
  const finger = async (page: Page, x1: number, y: number, x2: number, rest = 0) => {
    const c = await page.context().newCDPSession(page), send = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) => c.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y }] });
    await send("touchStart", x1); for (let i = 1; i <= 14; i++) { await send("touchMove", x1 + ((x2 - x1) * i) / 14); await page.waitForTimeout(16); } await page.waitForTimeout(rest); await send("touchEnd");
  };
  test("the pills over the shop can be slid with a finger, also when they are wider than the screen", async ({ page }) => {
    const middle = async (name: string) => { const b = (await page.locator(".rail").getByRole("link", { name, exact: true }).boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    await page.goto("/shop"); await expect(page.locator(".rail .liq[data-pill]")).toHaveCount(2);
    let a = await middle("All"), b = await middle("Winter cloth"); await finger(page, a.x, a.y, b.x); await expect(page).toHaveURL(/category=winter-cloth/);
    a = await middle("Most liked"); b = await middle("Highest price"); await finger(page, a.x, a.y, b.x); await expect(page).toHaveURL(/sort=high/);
    await page.setViewportSize({ width: 280, height: 700 }); await page.goto("/shop"); const sort = page.locator(".rail .liq").nth(1); await expect(sort).toHaveAttribute("data-over", "");
    a = await middle("Most liked"); await finger(page, a.x, a.y, 268, 1500); await expect(page).toHaveURL(/sort=high/); await expect.poll(() => sort.evaluate((e) => e.scrollLeft)).toBeGreaterThan(20);
  });
  test("the pictures of an item slide with a finger", async ({ page }) => {
    await page.goto("/p/festive-shine"); const b = (await page.locator(".track").boundingBox())!; await finger(page, b.x + b.width * 0.7, b.y + b.height * 0.75, b.x + b.width * 0.1); await expect(page.locator(".thumbs [aria-current]")).toHaveAttribute("aria-label", "Picture 2");
    await page.waitForTimeout(500); await finger(page, b.x + b.width * 0.88, b.y + b.height / 2, b.x + b.width * 0.2); await expect(page.locator(".thumbs [aria-current]")).toHaveAttribute("aria-label", "Picture 3"); // also when it starts on an arrow
  });
  test("the theme buttons stay in place when the address bar comes back", async ({ page }) => {
    await page.goto("/shop"); const dark = page.locator(".foot .theme").getByText("Dark"), over = async () => { const d = (await page.locator(".dock").boundingBox())!, t = (await dark.boundingBox())!; return d.y - t.y - t.height; };
    await expect.poll(async () => { await page.evaluate(() => scrollTo(0, 1e6)); return over(); }).toBeGreaterThan(0); await page.waitForTimeout(300); const before = await over(); await page.locator(".foot .theme").getByRole("radio", { name: "Dark" }).tap(); await page.setViewportSize({ width: 390, height: 724 });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark"); await expect.poll(over).toBeCloseTo(before, 0);
  });
});
test("on a phone the day moves with the page, also when somebody scrolls before it is loaded", async ({ browser }) => {
  const open = async () => { const c = await browser.newContext({ baseURL: "http://localhost:3100", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "no-preference" }); await c.addCookies([{ name: "intro", value: "1", url: "http://localhost:3100" }]); return c.newPage(); };
  const p = await open(), files: string[] = []; p.on("request", (r) => files.push(r.url())); await p.route("**/looks/masjid/*.webp", async (r) => { await new Promise((ok) => setTimeout(ok, 1200)); await r.continue(); });
  const end = () => p.evaluate(() => scrollTo(0, document.querySelector<HTMLElement>(".hero")!.offsetHeight - innerHeight)), top = () => p.evaluate(() => [...document.querySelector<HTMLCanvasElement>(".masjid canvas")!.getContext("2d")!.getImageData(20, 400, 1, 1).data].slice(0, 3).reduce((a, x) => a + x));
  await p.goto("/"); await expect(p.locator(".masjid[data-ready]")).toHaveCount(0); await end(); await expect(p.locator('.masjid[data-ready]')).toHaveCount(1); await expect(p.locator('.hero[data-time="night"]')).toHaveCount(1); await expect.poll(top).toBeLessThan(150);
  await p.evaluate(() => scrollTo(0, 0)); await expect(p.locator('.hero[data-time="day"]')).toHaveCount(1); await expect.poll(top).toBeGreaterThan(450); await expect.poll(() => files.filter((u) => u.includes("/looks/masjid/")).length).toBe(16);
  // without the pictures there is no empty stretch to scroll through
  const q = await open(); await q.route("**/looks/masjid/*.webp", (r) => r.abort()); await q.goto("/"); await expect(q.locator(".hero[data-still]")).toHaveCount(1); expect(await q.evaluate(() => document.querySelector<HTMLElement>(".hero")!.offsetHeight)).toBe(844);
});
