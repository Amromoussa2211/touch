// Small, shared helpers. Every test signs in the same way, the way a person does.
const { expect } = require("@playwright/test");

// The demo accounts seeded by prisma/seed.ts.
const ACCOUNTS = {
  customer: "01000003001",
  customer2: "01000003002",
  admin: "01000000001",
  salonOwner: "01000001001",
  stylist: "01000006001",
};

/** Sign in through the real OTP screen. The code is shown on the screen in demo mode. */
async function signIn(page, phone) {
  await page.goto("/login");
  await page.locator('input[name="phone"], input[type="tel"]').first().fill(phone);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL(/\/login\/otp/);
  const code = (await page.locator(".num").first().innerText()).replace(/\D/g, "").slice(0, 6);
  expect(code, "the demo OTP is printed on the OTP screen").toHaveLength(6);
  await page.locator('input[inputmode="numeric"], input[name="code"], input[name="otp"]').first().fill(code);
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
}

/** Sign out through the account screen, so the next test starts clean. */
async function signOut(page) {
  await page.context().clearCookies();
}

/** The first salon that has a booking link on the search screen. */
async function openFirstSalon(page) {
  await page.goto("/search");
  const link = page.locator('a[href^="/salon/"]').first();
  await expect(link).toBeVisible();
  await link.click();
  await page.waitForURL(/\/salon\//);
}

module.exports = { ACCOUNTS, signIn, signOut, openFirstSalon };
