import { expect, test } from "@playwright/test";
import { team } from "./help";
test("admin changes show up in the shop, also on pages that are already open", async ({ browser, page: shop }) => {
  const admin = await team(browser);
  await admin.goto("/admin/categories");
  const add = admin.locator("section", { has: admin.getByRole("heading", { name: "Add a category" }) });
  await add.getByLabel("Name").fill("Garden"); await add.getByRole("button").click();
  await expect(admin.getByText("Category added.")).toBeVisible();

  await admin.goto("/admin/products");
  await admin.getByText("Add a product").click();
  await admin.getByLabel("Name").fill("Brass Watering Can"); await admin.getByLabel("Description").fill("Holds five litres.");
  await admin.getByLabel("Price in rupees").fill("2000"); await admin.getByLabel("Stock").fill("3"); await admin.getByLabel("Category").selectOption("Garden");
  await admin.getByLabel("Picture", { exact: true }).setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("not a picture") });
  await admin.getByRole("button", { name: "Add product" }).click();
  await expect(admin.getByText("not a JPG, PNG or WebP")).toBeVisible();
  await expect(admin.getByLabel("Name")).toHaveValue("Brass Watering Can"); // typed text is kept
  await admin.getByLabel("Picture", { exact: true }).setInputFiles("public/brand/icon-512.png");
  await admin.getByRole("button", { name: "Add product" }).click();
  await expect(admin.getByText("Product added.")).toBeVisible();

  await shop.goto("/shop?category=garden");
  await shop.getByRole("link", { name: "Brass Watering Can" }).click();
  await expect(shop.getByText("Rs 2,000")).toBeVisible();
  const img = shop.locator(".silk img").first();
  expect(await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeTruthy();
  await shop.waitForTimeout(1000);

  await admin.goto("/admin/sales");
  await admin.getByLabel("Name").fill("Garden days"); await admin.getByLabel("Discount in percent").fill("25");
  await admin.getByLabel("What is on sale").selectOption("Garden"); await admin.getByRole("button", { name: "Add sale" }).click();
  await expect(admin.getByText("Sale added.")).toBeVisible();
  await expect(shop.getByText("Rs 1,500")).toBeVisible({ timeout: 25_000 }); // no reload on this page
  await shop.goto("/sale"); await expect(shop.getByRole("link", { name: "Brass Watering Can" })).toBeVisible();
  await admin.getByRole("row", { name: /Garden days/ }).getByRole("button", { name: "Turn off" }).click();
  await expect(admin.getByRole("row", { name: /Garden days/ }).getByRole("button", { name: "Turn on" })).toBeVisible();
  await shop.goto("/p/brass-watering-can"); await expect(shop.getByText("Rs 2,000")).toBeVisible();

  await admin.goto("/admin/products"); await admin.getByRole("link", { name: "Brass Watering Can" }).click();
  await admin.getByLabel("Hide from the shop").check(); await admin.getByRole("button", { name: "Save product" }).click();
  await expect(admin.getByText("Saved. The shop is updated.")).toBeVisible();
  expect((await shop.goto("/p/brass-watering-can"))!.status()).toBe(404);
  admin.on("dialog", (d) => d.accept());
  await admin.getByRole("button", { name: "Delete product" }).click(); await admin.waitForURL("**/admin/products");
  await expect(admin.getByRole("link", { name: "Brass Watering Can" })).toHaveCount(0);
  await admin.goto("/admin/activity"); await expect(admin.getByText("Deleted product Brass Watering Can")).toBeVisible();
});
