// The admin money screen: the platform's numbers and the transfer control.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");

test("the admin sees the money screen with the month's figures", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  await page.goto("/admin/money");
  await expect(page).toHaveURL(/\/admin\/money/);
  await expect(page.locator("body")).toContainText(/فلوس المنصة|تسوية الصالونات/, { timeout: 20_000 });
});
