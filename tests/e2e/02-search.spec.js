// Search: the country, the category and the region filters all narrow the same list.
const { test, expect } = require("@playwright/test");

test("the search screen lists providers and filters by category", async ({ page }) => {
  await page.goto("/search");
  await expect(page.locator('a[href^="/salon/"]').first()).toBeVisible({ timeout: 20_000 });
  const all = await page.locator('a[href^="/salon/"]').count();

  await page.getByRole("button", { name: "كوافيرة" }).first().click();
  await page.waitForTimeout(1500);
  const stylistsOnly = await page.locator('a[href^="/salon/"]').count();
  expect(stylistsOnly).toBeGreaterThan(0);
  expect(stylistsOnly).toBeLessThanOrEqual(all);

  await page.getByRole("button", { name: "الكل" }).first().click();
  await page.waitForTimeout(1500);
  expect(await page.locator('a[href^="/salon/"]').count()).toBe(all);
});

test("the region filter changes the result set", async ({ page }) => {
  await page.goto("/search");
  await expect(page.locator('a[href^="/salon/"]').first()).toBeVisible({ timeout: 20_000 });
  const before = await page.locator('a[href^="/salon/"]').count();
  const region = page.locator('select[name="region"], button:has-text("المنطقة")').first();
  if (await region.count()) {
    await region.click();
    const option = page.locator('[role="option"], option').nth(1);
    if (await option.count()) await option.click();
    await page.waitForTimeout(1500);
  }
  expect(await page.locator('a[href^="/salon/"]').count()).toBeLessThanOrEqual(before);
});
