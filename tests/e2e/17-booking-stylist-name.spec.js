// The stylist a customer picks is the stylist her booking names. The picker already shows a
// team member in the language she is reading, so the booking, the list and the request text
// have to name the same person the same way — a team row can carry two names, and the audit
// saw a booking say "فحص عضوة ٢" after the customer picked "Sara Abdallah".
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");

test("a booking names the stylist the customer picked, in the language she picked her in", async ({ page }) => {
  // the English switch, set the way the header sets it
  await page.context().addCookies([{ name: "touch_locale", value: "en", url: test.info().project.use.baseURL }]);
  await signIn(page, ACCOUNTS.customer2);

  // a seeded salon whose team carries both an Arabic and an English name
  await page.goto("/salon/studio-sara");
  await page.locator('a[href*="/book"]').first().click();
  await page.waitForURL(/\/book/);

  const staff = page.locator("button:has(img[alt])");
  await expect(staff.first()).toBeVisible({ timeout: 20_000 });
  const picked = (await staff.first().innerText()).split("\n")[0].trim();
  expect(picked, "the picker names the stylist in English").toMatch(/[A-Za-z]/);
  await staff.first().click();

  // a day with a free slot, the way a customer hunts for one
  const slots = page.locator("button").filter({ hasText: /\d{1,2}:\d{2}/ });
  const dateInput = page.locator('input[type="date"]').first();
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

  await page.getByRole("button", { name: /Confirm/ }).first().click();
  await page.waitForURL(/\/booking\//, { timeout: 30_000 });

  // the booking the server saved names the same person the picker did
  const lines = (await page.locator("body").innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
  const at = lines.findIndex((l) => l === "Stylist");
  expect(at, "the booking shows a stylist row").toBeGreaterThan(-1);
  expect(lines[at + 1], "the booking names the stylist the customer picked").toBe(picked);

  // and so does the request she sends the salon (the message itself stays Arabic)
  await expect(page.locator("pre")).toContainText(`مع ${picked}`);
});
