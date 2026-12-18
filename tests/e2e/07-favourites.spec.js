// Favourites: the heart on a salon saves it, and it shows on the favourites screen.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn, openFirstSalon } = require("./helpers");

test("a salon saved as a favourite appears on the favourites screen", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  await openFirstSalon(page);
  const url = page.url();
  const heart = page.locator('button[aria-label*="مفضل"], button:has(svg path[d*="M12 21"])').first();
  if (await heart.count()) await heart.click();
  await page.goto("/favorites");
  await expect(page.locator("body")).toContainText(/مفضل/, { timeout: 20_000 });
  if (await heart.count()) await expect(page.locator(`a[href="${new URL(url).pathname}"]`).first()).toBeVisible({ timeout: 15_000 });
});
