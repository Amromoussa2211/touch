// The two provider doors are two links, not one.
//
// /join/salon opens the salon application and /join/stylist opens the freelance stylist one,
// in both languages. The salon link used to answer with a cookie and a redirect, so the URL
// said /join/stylist and anyone who lost the cookie got the stylist form instead.
const { test, expect } = require("@playwright/test");
const { demoCode, typeCode } = require("./helpers");

/** sign a brand new number up as a provider and stop on the screen it lands on */
async function signUpProvider(page, phone, type, name) {
  await page.goto(`/login?type=${type}`);
  await page.locator('input[name="phone"]').first().fill(phone);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL(/\/login\/otp/);
  await typeCode(page, await demoCode(page));
  await page.waitForURL(/\/login\/name/, { timeout: 30_000 });
  await page.locator('input[name="name"]').first().fill(name);
  await page.locator('form button[type="submit"]').last().click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
}

/** the app reads its language from this cookie */
async function useEnglish(page) {
  await page.goto("/welcome");
  await page.context().addCookies([{ name: "touch_locale", value: "en", url: new URL(page.url()).origin }]);
}

test("each door opens its own application", async ({ page }) => {
  await signUpProvider(page, "01000009901", "salon", "صالون تجربة اللينك");
  await expect(page).toHaveURL(/\/join\/salon$/);
  await expect(page.getByRole("heading", { name: "سجّلي صالونك" })).toBeVisible();
  // the salon form asks for the English name of the salon; hers never does
  await expect(page.locator('input[name="nameEn"]')).toBeVisible();
  await page.context().clearCookies();

  await signUpProvider(page, "01000009902", "stylist", "كوافيرة تجربة اللينك");
  await expect(page).toHaveURL(/\/join\/stylist$/);
  await expect(page.getByRole("heading", { name: "سجّلي ككوافيرة" })).toBeVisible();
  await expect(page.locator('input[name="nameEn"]')).toHaveCount(0);
});

test("both doors read right in English", async ({ page }) => {
  await useEnglish(page);
  await signUpProvider(page, "01000009903", "salon", "Link Test Salon");
  await expect(page).toHaveURL(/\/join\/salon$/);
  await expect(page.getByRole("heading", { name: "Sign up your salon" })).toBeVisible();
  await page.context().clearCookies();

  await useEnglish(page);
  await signUpProvider(page, "01000009904", "stylist", "Link Test Stylist");
  await expect(page).toHaveURL(/\/join\/stylist$/);
  await expect(page.getByRole("heading", { name: "Sign up as a stylist" })).toBeVisible();
});
