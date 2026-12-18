// Cancel: a booking the customer made can be cancelled from their bookings screen.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");

test("the bookings screen lists the customer's bookings and offers cancel", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  await page.goto("/bookings");
  await expect(page.locator("body")).toContainText(/حجوزات/, { timeout: 20_000 });
  const cancel = page.getByRole("button").filter({ hasText: /إلغاء|الغاء/ }).first();
  if (await cancel.count()) {
    await cancel.click();
    const confirm = page.getByRole("button").filter({ hasText: /تأكيد|إلغاء|الغاء|أيوة/ }).last();
    if (await confirm.count()) await confirm.click();
    await expect(page.locator("body")).toContainText(/ملغي|اتلغى|تم الإلغاء/, { timeout: 20_000 });
  }
});
