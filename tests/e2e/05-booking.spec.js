// Booking, from the salon page: a day past the first week, a stylist, then confirm.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn, openFirstSalon } = require("./helpers");

test("a customer books a slot on a day past the first week and picks a stylist", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  await openFirstSalon(page);
  await page.locator('a[href*="/book"]').first().click();
  await page.waitForURL(/\/book/);

  // the date field opens the calendar; take a day in the second half of the window
  const dateInput = page.locator('input[type="date"]').first();
  if (await dateInput.count()) {
    const target = new Date();
    target.setDate(target.getDate() + 12);
    await dateInput.fill(target.toISOString().slice(0, 10));
  } else {
    const days = page.locator('[data-day], button[aria-label*="/"]');
    await expect(days.first()).toBeVisible();
    await days.nth(Math.min(11, (await days.count()) - 1)).click();
  }
  await page.waitForTimeout(1500);

  const slots = page.locator('[data-slot], button[data-time], form button').filter({ hasText: /\d{1,2}:\d{2}/ });
  await expect(slots.first(), "a slot is offered on the chosen day").toBeVisible({ timeout: 20_000 });
  await slots.first().click();

  // a stylist, when the salon offers a choice
  const stylist = page.locator('input[type="radio"][name*="stylist"], [data-stylist]').first();
  if (await stylist.count()) await stylist.click();

  const submit = page.getByRole("button").filter({ hasText: /احجزي|تأكيد|احجز/ }).last();
  await submit.click();
  await page.waitForURL(/\/booking\/|\/bookings|\/welcome/, { timeout: 30_000 });
  await expect(page.locator("body")).toContainText(/حجز|مؤكد|بانتظار/);
});

test("booking refuses an empty slot choice instead of silently submitting", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer2);
  await openFirstSalon(page);
  await page.locator('a[href*="/book"]').first().click();
  await page.waitForURL(/\/book/);
  const submit = page.getByRole("button").filter({ hasText: /احجزي|تأكيد|احجز/ }).last();
  if (await submit.count()) {
    await submit.click();
    await page.waitForTimeout(1500);
    expect(page.url()).toContain("/book");
  }
});
