// A booking link can outlive the service it names.
//
// The salon screen is cached for a minute and every row under "الخدمات والأسعار" is a link to
// /book carrying the id that page was rendered with. When the owner hides that service while
// the cached page is still being served, the link still hands /book an id the salon no longer
// offers - and the screen used to read every day as "اليوم ده مكتمل", so the customer could not
// book at all and nothing on the screen said why.
//
// Three answers, on the same screen:
//   1. a live id opens the service it names, the way it always did;
//   2. a dead id says the service is gone, lists the live ones, and recomputes the slots and the
//      price from the replacement the customer picks - nothing is chosen for her;
//   3. a salon with nothing on offer says so, instead of showing a full month.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");
const { PrismaClient } = require("@prisma/client");

const db = new PrismaClient();
// a venue no other spec books at, so the rows hidden here belong to this file alone
const SLUG = "hair-house";
// inside the 30-day window the booking screen shows, past the week the seeded rows sit in
const DAY_INDEX = 12;

const NOTICE = "الخدمة اللي اخترتيها مابقاش متاحة";
const FULL = "اليوم ده مكتمل";
const NONE = "مفيش خدمات متاحة للحجز";

async function loadSalon() {
  const salon = await db.salon.findFirst({
    where: { slug: SLUG },
    include: { services: { orderBy: { sortOrder: "asc" } } },
  });
  expect(salon, `the salon ${SLUG} exists in the seed`).toBeTruthy();
  return salon;
}

/** hide or show exactly the rows this test was given, and put them back the way they were */
async function restoreServices(rows) {
  for (const row of rows) await db.service.update({ where: { id: row.id }, data: { isActive: row.isActive } });
}

/**
 * Put the salon's week in a state where the day this test reads has starts on it, whatever day
 * of the week it lands on and whatever the seed left on that day. Returns the undo.
 */
async function openTheWeek(salon) {
  const hours = await db.salonHours.findMany({ where: { salonId: salon.id } });
  const off = await db.salonTimeOff.findMany({ where: { salonId: salon.id, startsAt: { lt: new Date(Date.now() + 40 * 86400000) } } });
  for (let weekday = 0; weekday < 7; weekday++) {
    await db.salonHours.upsert({
      where: { salonId_weekday: { salonId: salon.id, weekday } },
      create: { salonId: salon.id, weekday, openMin: 9 * 60, closeMin: 21 * 60, closed: false },
      update: { openMin: 9 * 60, closeMin: 21 * 60, closed: false },
    });
  }
  if (off.length) await db.salonTimeOff.deleteMany({ where: { id: { in: off.map((o) => o.id) } } });
  return async () => {
    await db.salonHours.deleteMany({ where: { salonId: salon.id } });
    for (const h of hours) {
      await db.salonHours.create({ data: { salonId: h.salonId, weekday: h.weekday, openMin: h.openMin, closeMin: h.closeMin, closed: h.closed } });
    }
    for (const o of off) {
      await db.salonTimeOff.create({ data: { salonId: o.salonId, startsAt: o.startsAt, endsAt: o.endsAt, reason: o.reason } });
    }
  };
}

/** the money the summary block prints at the bottom of the form */
async function total(page) {
  const row = page.getByText("الإجمالي", { exact: true }).locator("..");
  return (await row.locator("b").innerText()).trim();
}

/** the starts the grid offers on the day that is open */
async function slotLabels(page) {
  return (await page.locator("div.grid.grid-cols-3 button").allInnerTexts()).map((s) => s.trim());
}

test("a service the salon still offers opens the way it always did", async ({ page }) => {
  const salon = await loadSalon();
  const live = salon.services.filter((s) => s.isActive);
  expect(live.length, "the salon offers a service to book").toBeGreaterThan(0);
  const wanted = live[live.length - 1];

  await signIn(page, ACCOUNTS.customer2);
  await page.goto(`/salon/${SLUG}/book?service=${wanted.id}`);

  // the service the link named is the service the form will send
  await expect(page.locator('input[name="serviceId"]')).toHaveValue(wanted.id);
  // the summary names it, and its own price is the total
  const serviceRow = page.getByText("الخدمة", { exact: true }).locator("..");
  await expect(serviceRow).toContainText(wanted.name);
  expect(await total(page)).not.toContain("لسه مختارتيش");
  // and nothing on the screen claims the service is gone
  await expect(page.getByText(NOTICE)).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(NOTICE);
});

test("a service the salon no longer offers is named as gone, and the replacement drives the slots and the price", async ({ page }) => {
  const salon = await loadSalon();
  const live = salon.services.filter((s) => s.isActive);
  expect(live.length, "the salon offers more than one service").toBeGreaterThan(1);
  const gone = live[0];
  const replacement = live[1];
  const restoreHours = await openTheWeek(salon);
  const before = salon.services.map((s) => ({ id: s.id, isActive: s.isActive }));

  try {
    // the salon the replacement is: the same screen, opened with the id the salon still offers.
    // This is the answer the stale screen has to reach by itself once she picks it.
    await signIn(page, ACCOUNTS.customer2);
    await page.goto(`/salon/${SLUG}/book?service=${replacement.id}`);
    await page.locator(`button[data-day="${DAY_INDEX}"]`).click();
    await page.waitForTimeout(300); // the day is client-side state, not a navigation
    const expectedSlots = await slotLabels(page);
    expect(expectedSlots.length, "the day this test reads has starts on it").toBeGreaterThan(0);
    const expectedTotal = await total(page);

    // the link that outlived its service
    await db.service.update({ where: { id: gone.id }, data: { isActive: false } });
    await page.goto(`/salon/${SLUG}/book?service=${gone.id}`);

    // it says so, in words, instead of reading the whole week as full
    await expect(page.getByText(NOTICE)).toBeVisible();
    await expect(page.locator("body")).not.toContainText(FULL);
    // nothing is chosen in her place: no service, no price, no time, no way to submit
    await expect(page.locator('input[name="serviceId"]')).toHaveValue("");
    await expect(page.getByRole("button", { name: /تأكيد الحجز/ }).first()).toBeDisabled();
    expect(await total(page)).toContain("لسه مختارتيش");
    // the live services are all there to pick from, and the hidden one is not offered
    await expect(page.locator("form").getByText(replacement.name, { exact: true })).toBeVisible();
    await expect(page.locator("form").getByText(gone.name, { exact: true })).toHaveCount(0);

    // she picks the replacement: the price and the starts come from it, not from the dead link
    await page.locator("form").getByText(replacement.name, { exact: true }).click();
    await expect(page.locator('input[name="serviceId"]')).toHaveValue(replacement.id);
    // and the notice goes: she is looking at a live service she just chose, not at a dead link
    await expect(page.getByText(NOTICE)).toHaveCount(0);
    await page.locator(`button[data-day="${DAY_INDEX}"]`).click();
    await page.waitForTimeout(300);
    expect(await slotLabels(page), "the starts are the replacement service's own").toEqual(expectedSlots);
    expect(await total(page), "the price is the replacement service's own").toBe(expectedTotal);

    // and only now can she book
    await page.locator("div.grid.grid-cols-3 button").first().click();
    await expect(page.getByRole("button", { name: /تأكيد الحجز/ }).first()).toBeEnabled();
  } finally {
    await restoreServices(before);
    await restoreHours();
  }
});

test("a salon with nothing on offer reads unavailable, not full", async ({ page }) => {
  const salon = await loadSalon();
  const before = salon.services.map((s) => ({ id: s.id, isActive: s.isActive }));

  try {
    await db.service.updateMany({ where: { id: { in: before.map((s) => s.id) } }, data: { isActive: false } });
    await signIn(page, ACCOUNTS.customer2);
    await page.goto(`/salon/${SLUG}/book`);

    await expect(page.locator("body")).toContainText(NONE);
    // a month of days that can only ever be empty is not an answer
    await expect(page.locator("body")).not.toContainText(FULL);
    await expect(page.locator("body")).not.toContainText("مواعيد فاضية");
    await expect(page.getByRole("button", { name: /تأكيد الحجز/ })).toHaveCount(0);
  } finally {
    await restoreServices(before);
  }
});
