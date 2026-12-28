import { expect, type Browser, type Page } from "@playwright/test";
import { env } from "../../playwright.config";
export { env };
export async function team(browser: Browser, who: "ADMIN" | "STAFF" = "ADMIN") {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/staff/login");
  await login(page, env[`SEED_${who}_EMAIL`], env[`SEED_${who}_PASSWORD`]);
  await page.waitForURL(who === "ADMIN" ? "**/admin" : "**/staff");
  return page;
}
export async function login(page: Page, email: string, password: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.locator("main").getByRole("button", { name: "Log in" }).click();
}
export async function customer(browser: Browser, name: string, city = "Sialkot") {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/signup");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Email").fill(`${name.toLowerCase().replace(/\W/g, "")}@example.com`);
  await page.getByLabel("Mobile number").fill("+92 300 1234567");
  await page.getByLabel("City").selectOption(city);
  await page.getByLabel("Password", { exact: true }).fill("customer-pass-1");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { name: /^Hello/ })).toBeVisible();
  return page;
}
