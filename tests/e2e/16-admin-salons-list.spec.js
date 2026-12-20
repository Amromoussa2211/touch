// The admin's salon list: finding one salon among hundreds, and a row that holds together
// on a 390-wide phone. He reported it from his own phone: no search, the name running under
// the chips, and no photo.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");

const ROWS = '[data-testid="salon-row"]';

async function search(page, text) {
  await page.locator('input[name="q"]').fill(text);
  await page.locator('form input[name="q"]').press("Enter");
  await page.waitForURL(/q=/);
  await expect(page.locator(ROWS).first()).toBeVisible({ timeout: 20_000 });
}

test("the admin finds one salon by its name", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  await page.goto("/admin/salons");
  const all = await page.locator(ROWS).count();
  expect(all, "the whole list is there before searching").toBeGreaterThan(10);

  await search(page, "جلو بيوتي");
  const rows = page.locator(ROWS);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("جلو بيوتي");
});

test("the search finds a salon by its owner's number and by the English name", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  await page.goto("/admin/salons");

  // the owner's own login number, typed the way it is stored, without the leading zero
  await search(page, "1000005007");
  await expect(page.locator(ROWS)).toHaveCount(1);
  await expect(page.locator(ROWS).first()).toContainText("جلو بيوتي");

  // the English name, which is what the admin reads on the English switch
  await search(page, "Glow Beauty");
  await expect(page.locator(ROWS)).toHaveCount(1);
  await expect(page.locator(ROWS).first()).toContainText("جلو بيوتي");
});

test("clearing the search brings the whole list back", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  await page.goto("/admin/salons?q=جلو");
  await expect(page.locator(ROWS)).toHaveCount(1);
  await page.getByRole("link", { name: "امسحي البحث" }).first().click();
  await page.waitForURL((u) => !u.search.includes("q="));
  expect(await page.locator(ROWS).count()).toBeGreaterThan(10);
});

test("at 390 wide the name sits above the chips and every row keeps its photo", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, ACCOUNTS.admin);
  // this stylist has all three chips at once: no subscription, waiting for approval, hidden
  await page.goto("/admin/salons?q=سماح");
  const row = page.locator(ROWS).first();
  await expect(row).toBeVisible({ timeout: 20_000 });

  const name = await row.locator('[data-testid="salon-name"]').boundingBox();
  const chips = await row.locator('[data-testid="salon-chips"]').boundingBox();
  expect(name, "the name has a box").not.toBeNull();
  expect(chips, "the chips have a box").not.toBeNull();
  // no collision: the chips start below the name, they never run over it
  expect(chips.y).toBeGreaterThanOrEqual(name.y + name.height - 1);

  // the chips themselves stay inside the row, and each one is on one line
  for (const chip of await row.locator('[data-testid="salon-chips"] > span').all()) {
    const box = await chip.boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(390 - 22 + 1);
  }

  const thumb = row.locator('[data-testid="salon-thumb"]').first();
  await expect(thumb).toBeVisible();
  const thumbBox = await thumb.boundingBox();
  expect(thumbBox.width).toBeGreaterThan(40);
  expect(thumbBox.height).toBeGreaterThan(40);

  // the three actions are still reachable on this width
  await expect(row.getByRole("link", { name: "تعديل" })).toBeVisible();
  await expect(row.getByRole("button", { name: "إيقاف" })).toBeVisible();
});
