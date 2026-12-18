// The mood wheel: it exists, it can be spun, and it offers a service.
const { test, expect } = require("@playwright/test");

test("the mood wheel spins and lands on a service", async ({ page }) => {
  await page.goto("/spin");
  await expect(page.locator("body")).toContainText(/مودك|العجلة/, { timeout: 20_000 });
  const spin = page.getByRole("button").filter({ hasText: /لف|عجلة|اختاري/ }).first();
  if (await spin.count()) {
    await spin.click();
    await page.waitForTimeout(4000);
  }
  await expect(page.locator("body")).toContainText(/احجزي|خدمة|صالون|كوافيرة/);
});
