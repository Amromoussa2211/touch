// The two provider dashboards: the salon owner's day and the freelance stylist's day.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");

test("the salon owner sees their dashboard", async ({ page }) => {
  await signIn(page, ACCOUNTS.salonOwner);
  await page.goto("/owner");
  await expect(page).toHaveURL(/\/owner/);
  await expect(page.locator("body")).toContainText(/النهاردة|بانتظار الرد|مؤكد/, { timeout: 20_000 });
});

test("the freelance stylist sees their dashboard", async ({ page }) => {
  await signIn(page, ACCOUNTS.stylist);
  await page.goto("/owner");
  await expect(page).toHaveURL(/\/owner/);
  await expect(page.locator("body")).toContainText(/النهاردة|حجوزات|مواعيد/, { timeout: 20_000 });
});
