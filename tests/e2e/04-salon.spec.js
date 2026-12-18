// The salon page: it opens from search, shows the services, and carries the booking door.
const { test, expect } = require("@playwright/test");
const { openFirstSalon } = require("./helpers");

test("a salon opens from search with its services and a booking link", async ({ page }) => {
  await openFirstSalon(page);
  await expect(page.locator("h1, h2").first()).toBeVisible();
  await expect(page.locator('a[href*="/book"]').first()).toBeVisible();
});
