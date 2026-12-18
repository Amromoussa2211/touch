// Booking, from the salon page: a day past the first week, a stylist, then confirm.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn, openFirstSalon } = require("./helpers");

test("a customer books a slot on a day past the first week and picks a stylist", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer);
  // a venue rather than a freelance stylist: her own place needs an address pin
  await openFirstSalon(page, "/search?who=salon");
  await page.locator('a[href*="/book"]').first().click();
  await page.waitForURL(/\/book/);

  // a stylist, when the salon offers a choice. Picking one clears the slot, so she comes first.
  const staff = page.locator("button:has(img[alt])");
  if (await staff.count()) await staff.first().click();

  // a day in the second half of the window: the date field opens any day the salon shows
  const dateInput = page.locator('input[type="date"]').first();
  const slots = page.locator("button").filter({ hasText: /\d{1,2}:\d{2}/ });
  let offered = 0;
  for (const offset of [12, 13, 14, 15, 16, 17, 18]) {
    const target = new Date();
    target.setDate(target.getDate() + offset);
    await dateInput.fill(target.toISOString().slice(0, 10));
    await page.waitForTimeout(800);
    offered = await slots.count();
    if (offered > 0) break;
  }
  expect(offered, "a slot is offered on a day past the first week").toBeGreaterThan(0);
  await slots.first().click();

  const submit = page.getByRole("button", { name: /تأكيد الحجز/ }).first();
  await expect(submit).toBeEnabled();
  await submit.click();
  await page.waitForURL(/\/booking\/|\/bookings/, { timeout: 30_000 });
  await expect(page.locator("body")).toContainText(/حجز|مؤكد|بانتظار/);
});

test("booking refuses an empty slot choice instead of silently submitting", async ({ page }) => {
  await signIn(page, ACCOUNTS.customer2);
  await openFirstSalon(page, "/search?who=salon");
  await page.locator('a[href*="/book"]').first().click();
  await page.waitForURL(/\/book/);
  const submit = page.getByRole("button", { name: /تأكيد الحجز/ }).first();
  await expect(submit).toBeDisabled();
  expect(page.url()).toContain("/book");
});
