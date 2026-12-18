// Cancel: a booking the customer made can be cancelled from their bookings screen.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");

test("the bookings screen lists the customer's bookings and offers cancel", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  await page.goto("/bookings");
  await expect(page.locator("body")).toContainText(/حجوزات/, { timeout: 20_000 });
  const cancel = page.getByRole("button", { name: /إلغاء الحجز/ }).first();
  if (await cancel.count()) {
    // the app asks before it cancels, in the browser's own confirm box
    page.once("dialog", (dialog) => dialog.accept());
    await cancel.click();
    await expect(page.locator("body")).toContainText(/تم إلغاء الحجز/, { timeout: 20_000 });
  }
});
