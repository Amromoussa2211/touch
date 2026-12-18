// The door: a phone number, the code printed on the OTP screen, and a session.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn, signOut } = require("./helpers");

test("a customer signs in with the OTP code and lands on their account", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  await page.goto("/account");
  await expect(page.locator("body")).toContainText(/حساب|موبايل/);
});

test("the admin signs in and reaches the admin home", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin/);
  await expect(page.locator("body")).not.toContainText("401");
  await signOut(page);
});

test("a wrong code is refused", async ({ page }) => {
  await page.goto("/login");
  await page.locator('input[name="phone"], input[type="tel"]').first().fill(ACCOUNTS.customer2);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL(/\/login\/otp/);
  await page.locator('input[inputmode="numeric"], input[name="code"], input[name="otp"]').first().fill("000000");
  await expect(page.locator("body")).toContainText(/الكود مش صح|محاولات كتير/, { timeout: 15_000 });
});
