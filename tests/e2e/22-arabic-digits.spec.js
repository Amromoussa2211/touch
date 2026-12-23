// The keyboard a person uses must not decide whether she can sign in.
//
// An Arabic keyboard types ٠١٠٠٠٠٠٣٠٠١, and everything that reads a phone counts in ASCII
// digits, so the number used to be refused and no code was sent. The field converts what it
// reads and the server converts again, so both a typed and a pasted number arrive as digits.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, demoCode, typeCode } = require("./helpers");

/** 01000003001 → ٠١٠٠٠٠٠٣٠٠١ */
const arabicDigits = (ascii) => ascii.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);

test("a number typed in Arabic-Indic digits still reaches the code screen", async ({ page }) => {
  await page.goto("/login");
  const field = page.locator('input[name="phone"]').first();
  await field.click();
  await field.pressSequentially(arabicDigits(ACCOUNTS.customer), { delay: 15 });
  // the field shows the number the app will store, not the glyphs the keyboard produced
  await expect(field).toHaveValue(ACCOUNTS.customer);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL(/\/login\/otp/);
  const code = await demoCode(page);
  expect(code, "the demo OTP is printed on the OTP screen").toHaveLength(6);
  await typeCode(page, code);
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
});

test("a number pasted in Arabic-Indic digits reaches the code screen too", async ({ page }) => {
  await page.goto("/login");
  const field = page.locator('input[name="phone"]').first();
  // a paste is one input event, not ten keystrokes: the same conversion has to happen
  await field.fill(arabicDigits(ACCOUNTS.customer2));
  await expect(field).toHaveValue(ACCOUNTS.customer2);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL(/\/login\/otp/);
  await expect(page.locator("body")).toContainText(/كود|OTP/i);
});
