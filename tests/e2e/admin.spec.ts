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
  await admin.getByLabel("Name", { exact: true }).fill("Brass Watering Can"); await admin.getByLabel("Description").fill("Holds five litres.");
  await admin.getByLabel("Price in rupees").fill("2000"); await admin.getByLabel("Stock").fill("3"); await admin.getByLabel("Category").selectOption("Garden");
  await admin.getByRole("button", { name: "Add a colour" }).click(); await admin.getByLabel("Name of colour 1").fill("Brass"); await admin.getByLabel("Materials").fill("Matt, Polished");
  await admin.getByLabel("our tailors can stitch").uncheck();
  const pictures = admin.getByLabel("Pictures", { exact: true });
  await pictures.setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("not a picture") }); await expect(admin.getByText("not a JPG, PNG or WebP")).toBeVisible();
  await pictures.setInputFiles(["public/brand/icon-512.png", "public/brand/logo-gold.png"]); await pictures.setInputFiles("public/looks/satin.webp"); await expect(admin.locator(".photos li")).toHaveCount(3);
  await admin.getByRole("button", { name: "Remove picture 1" }).click(); await expect(admin.locator(".photos li")).toHaveCount(2); await admin.getByRole("radio", { name: "Silk view" }).nth(1).check();
  await admin.getByRole("button", { name: "Add product" }).click();
  await expect(admin.getByText("Product added.")).toBeVisible();

  await shop.goto("/shop?category=garden");
  await shop.getByRole("link", { name: "Brass Watering Can" }).click();
  await expect(shop.getByText("Rs 2,000")).toBeVisible();
  await expect(shop.getByLabel("Brass", { exact: true })).toBeChecked(); await expect(shop.getByText("Polished")).toBeVisible(); await expect(shop.getByText("Stitching")).toHaveCount(0);
  const img = shop.locator(".gallery img").first();
  expect(await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth)).toBeTruthy();
  await shop.waitForTimeout(1000);
  await admin.goto("/admin/products"); await admin.getByRole("link", { name: "Brass Watering Can" }).first().click(); const li = admin.locator(".photos li"), silk = shop.locator(".silk img"); await expect(li).toHaveCount(2);
  await admin.getByLabel("New photo").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("not a picture") }); await admin.getByRole("button", { name: "Add photo" }).click(); await expect(admin.getByText("not a JPG, PNG or WebP")).toBeVisible();
  const picture = (n: number) => li.nth(n).locator("img").getAttribute("src"); await expect(li.nth(1).getByText("Silk view")).toBeVisible();
  await shop.getByRole("button", { name: "Silk view" }).click(); await expect(shop.locator(".silk[data-ready]")).toHaveCount(1); await expect(silk).toHaveAttribute("src", (await picture(1))!); // the picture chosen while adding the item
  await admin.getByLabel("New photo").setInputFiles("public/brand/logo-gold.png"); await admin.getByRole("button", { name: "Add photo" }).click(); await expect(admin.getByText("Photo added.")).toBeVisible(); await expect(li).toHaveCount(3);
  await li.nth(2).getByRole("button", { name: "Use as silk" }).click(); await expect(li.nth(2).getByText("Silk view")).toBeVisible(); await shop.reload(); await shop.getByRole("button", { name: "Silk view" }).click(); await expect(silk).toHaveAttribute("src", (await picture(2))!);
  for (const n of [2, 1]) { admin.once("dialog", (d) => d.accept()); await li.nth(n).getByRole("button", { name: "Remove" }).click(); await expect(li).toHaveCount(n); } // without the chosen picture it is the first one again
  await expect(li.first().getByText("Silk view")).toBeVisible(); await shop.reload(); await expect(shop.locator(".track .shot")).toHaveCount(1); await expect(shop.getByRole("button", { name: "Next picture" })).toHaveCount(0);


  await admin.goto("/admin/sales");
  await admin.getByLabel("Name").fill("Garden days"); await admin.getByLabel("Discount in percent").fill("25");
  await admin.getByLabel("What is on sale").selectOption("Garden"); await admin.getByRole("button", { name: "Add sale" }).click();
  await expect(admin.getByText("Sale added.")).toBeVisible();
  await expect(shop.getByText("Rs 1,500")).toBeVisible({ timeout: 25_000 }); // no reload on this page
  await shop.goto("/sale"); await expect(shop.getByRole("link", { name: "Brass Watering Can" })).toBeVisible();
  await admin.getByRole("row", { name: /Garden days/ }).getByRole("button", { name: "Turn off" }).click();
  await expect(admin.getByRole("row", { name: /Garden days/ }).getByRole("button", { name: "Turn on" })).toBeVisible();
  await admin.goto("/admin/settings"); await admin.getByLabel("Tailoring price in rupees").fill("2600"); await admin.getByLabel("Tailors").fill("Master Aslam, Master Rafiq, Master Bashir"); await admin.getByRole("button", { name: "Save settings" }).click(); await expect(admin.getByText("Saved. The shop is updated.")).toBeVisible();
  await shop.goto("/p/festive-shine"); await shop.getByRole("radio", { name: /^Stitched/ }).check(); await expect(shop.getByText("+ Rs 2,600")).toBeVisible(); await expect(shop.getByText("Master Bashir")).toBeVisible();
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
