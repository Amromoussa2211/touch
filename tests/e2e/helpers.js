// Small, shared helpers. Every test signs in the same way, the way a person does.
const { expect } = require("@playwright/test");

// The demo accounts seeded by prisma/seed.ts. `stylist` is an individual stylist,
// which the app models as the owner of her own one-woman salon.
const ACCOUNTS = {
  customer: "01000003001",
  customer2: "01000003002",
  admin: "01000000001",
  salonOwner: "01000001001",
  stylist: "01000001011",
};

/** the six digit boxes of the OTP screen, one digit each */
function otpBoxes(page) {
  return page.locator('input[inputmode="numeric"][maxlength="1"]');
}

/** the code demo mode prints in its own box on the OTP screen */
async function demoCode(page) {
  const text = await page.getByTestId("demo-otp").innerText();
  return text.replace(/\D/g, "").slice(0, 6);
}

/** put a code in the boxes one digit at a time, the way a person taps it in */
async function typeCode(page, code) {
  const boxes = otpBoxes(page);
  for (let i = 0; i < code.length; i++) await boxes.nth(i).fill(code[i]);
}

/** Sign in through the real OTP screen. The code is shown on the screen in demo mode. */
async function signIn(page, phone) {
  await page.goto("/login");
  await page.locator('input[name="phone"]').first().fill(phone);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL(/\/login\/otp/);
  const code = await demoCode(page);
  expect(code, "the demo OTP is printed on the OTP screen").toHaveLength(6);
  await typeCode(page, code);
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
}

/** Sign out through the account screen, so the next test starts clean. */
async function signOut(page) {
  await page.context().clearCookies();
}

/** The first salon on the search screen; `query` narrows the list first. */
async function openFirstSalon(page, query = "/search") {
  await page.goto(query);
  const link = page.locator('a[href^="/salon/"]').first();
  await expect(link).toBeVisible({ timeout: 20_000 });
  await link.click();
  await page.waitForURL(/\/salon\//);
}

module.exports = { ACCOUNTS, demoCode, typeCode, signIn, signOut, openFirstSalon };
