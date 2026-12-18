// The shop: a product goes into the cart, the cart reaches checkout, and checkout stops at payment.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");

test("a product reaches the checkout payment step without paying", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  await page.goto("/shop");
  const product = page.locator('a[href*="/shop/"]').first();
  await expect(product).toBeVisible({ timeout: 20_000 });
  await product.click();
  await page.waitForURL(/\/shop\//);

  const add = page.getByRole("button", { name: "ضيفي للسلة" }).first();
  await expect(add).toBeVisible({ timeout: 15_000 });
  await add.click();
  await expect(page.locator('a[href="/cart"]').first()).toBeVisible({ timeout: 15_000 });

  await page.goto("/cart");
  await expect(page.locator("body")).toContainText(/السلة/, { timeout: 20_000 });
  await page.locator('a[href="/checkout"]').first().click();
  await page.waitForURL(/\/checkout/, { timeout: 20_000 });

  // the payment step is where the test stops: the transfer link is offered, nothing is paid
  await page.getByRole("button", { name: "إنستا باي" }).first().click();
  await expect(page.locator('[aria-label*="إنستا باي"]').first()).toBeVisible({ timeout: 20_000 });
});
