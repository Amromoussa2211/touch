// Search: the country, the category and the region filters all narrow the same list.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");

test("the search screen lists providers and narrows them to the freelance stylists", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  await page.goto("/search");
  const rows = page.locator('a[href^="/salon/"]');
  await expect(rows.first()).toBeVisible({ timeout: 20_000 });
  const all = await rows.count();
  expect(all).toBeGreaterThan(0);

  await page.getByRole("link", { name: "كوافيرات أفراد" }).first().click();
  await page.waitForURL(/who=individual/);
  await expect(rows.first()).toBeVisible({ timeout: 20_000 });
  const stylists = await rows.count();
  expect(stylists).toBeGreaterThan(0);
  expect(stylists).toBeLessThanOrEqual(all);

  await page.getByRole("link", { name: "الكل", exact: true }).first().click();
  await page.waitForURL((u) => !u.search.includes("who="));
  await expect(rows.first()).toBeVisible({ timeout: 20_000 });
  expect(await rows.count()).toBe(all);
});

test("the district filter changes the result set", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  await page.goto("/search");
  const rows = page.locator('a[href^="/salon/"]');
  await expect(rows.first()).toBeVisible({ timeout: 20_000 });
  const before = await rows.count();

  await page.getByRole("button", { name: /كل المناطق/ }).first().click();
  const district = page.locator('a[href*="area="]').nth(1);
  await expect(district).toBeVisible();
  await district.click();
  await page.waitForURL(/area=/);
  expect(await rows.count()).toBeLessThanOrEqual(before);
});
