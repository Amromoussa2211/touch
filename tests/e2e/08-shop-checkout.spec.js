// The shop: a product goes into the cart, the cart reaches checkout, and checkout stops at payment.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");

test("a product reaches the checkout payment step without paying", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  await page.goto("/shop");
  await expect(page.locator('a[href*="/product"], a[href*="/shop/"]').first()).toBeVisible({ timeout: 20_000 });
  await page.locator('a[href*="/product"], a[href*="/shop/"]').first().click();
  await page.waitForTimeout(1500);

  const add = page.getByRole("button").filter({ hasText: /أضيفي|اضيفي|السلة|اشتري/ }).first();
  await expect(add).toBeVisible({ timeout: 15_000 });
  await add.click();
  await page.waitForTimeout(1500);

  await page.goto("/cart");
  await expect(page.locator("body")).toContainText(/السلة/, { timeout: 20_000 });
  const checkout = page.locator('a[href*="/checkout"], button:has-text("الدفع")').first();
  await expect(checkout).toBeVisible();
  await checkout.click();
  await page.waitForURL(/\/checkout/, { timeout: 20_000 });
  // the payment step is where the test stops: nothing is paid
  await expect(page.locator('button[aria-label*="إنستا باي"], button[aria-label*="InstaPay"]').first()).toBeVisible({ timeout: 20_000 });
});
