// The terms changed: a line at the top of the app, and the screen behind it.
// It is a prompt, not a wall — nothing is blocked and the banner can be put away.
//
// This spec accepts for the accounts it uses, so it expects a freshly seeded database,
// the same way the booking and order specs do. Tests that accept run last.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn, signOut } = require("./helpers");

const bannerLink = 'a[href^="/consent"]';

test("the admin is not asked, and the switch is on his header", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin/);
  await expect(page.locator(bannerLink)).toHaveCount(0);
  await expect(page.getByText("EN", { exact: true }).first()).toBeVisible();
  await signOut(page);
});

test("the banner can be put away, and nothing behind it is blocked", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer2);
  await expect(page.locator(bannerLink).first(), "a signed-in person with no consent row is asked").toBeVisible();
  await page.getByRole("button", { name: /شيلها/ }).first().click();
  await expect(page.locator(bannerLink)).toHaveCount(0);
  // the app keeps working with no consent row at all
  await page.goto("/bookings");
  await expect(page).toHaveURL(/\/bookings/);
  await page.goto("/shop");
  await expect(page).toHaveURL(/\/shop/);
  await signOut(page);
});

test("the consent screen never sends you back to itself", async ({ page }) => {
  await signIn(page, ACCOUNTS.salonOwner);
  await page.goto("/consent?next=%2Fconsent");
  await expect(page).toHaveURL(/\/consent/);
  await page.locator('button:has-text("أوافق")').first().click();
  // "/consent" as the next path falls back to the app's home for her role, never a loop
  await page.waitForURL((u) => !u.pathname.startsWith("/consent"), { timeout: 20_000 });
  await expect(page).toHaveURL(/\/(owner|$|\?)/);
  await signOut(page);
});

test("the banner asks once, and accepting records it", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  const link = page.locator(bannerLink).first();
  await expect(link, "a signed-in person with no consent row is asked").toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/consent/);
  await expect(page.locator("body")).toContainText(/أوافق/);
  await page.locator('button:has-text("أوافق")').first().click();
  await page.waitForURL((u) => !u.pathname.startsWith("/consent"), { timeout: 20_000 });
  // recorded: the banner is gone on the next screen, and the terms say so
  await page.goto("/");
  await expect(page.locator(bannerLink), "the banner does not come back once accepted").toHaveCount(0);
  await page.goto("/terms");
  await expect(page.locator("body")).toContainText(/وافقت على النسخة/);
  await signOut(page);
});
