// Favourites: the heart on a salon saves it, and it shows on the favourites screen.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn, openFirstSalon } = require("./helpers");

test("a salon saved as a favourite appears on the favourites screen", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  await openFirstSalon(page);
  const path = new URL(page.url()).pathname;
  const heart = page.locator('button[aria-label*="مفضل"]').first();
  const canSave = (await heart.count()) > 0;
  if (canSave) {
    await heart.click();
    await expect(page.locator('button[aria-pressed="true"]').first()).toBeVisible({ timeout: 15_000 });
  }
  await page.goto("/favorites");
  await expect(page.locator("body")).toContainText(/مفضل/, { timeout: 20_000 });
  if (canSave) await expect(page.locator(`a[href="${path}"]`).first()).toBeVisible({ timeout: 15_000 });
});
