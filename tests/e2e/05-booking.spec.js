// Booking, from the salon page: a day past the first week, a stylist, then confirm.
//
// This test used to open whichever salon the search list returned first and then walk days
// 12 to 18 hoping that salon had a free start on one of them. Its result therefore belonged to
// the seed, not to the app: the list's tie order picked the salon, and that salon's own rows -
// its week, its days off, its lead time, the live bookings sitting on it - decided whether any
// of those seven days had a start on it. On the committed seed it passed at 21:32 and failed at
// 21:26 on the same commit.
//
// So it now builds its own precondition, the way 18-booking-cutoff does: it names the salon and
// the stylist it needs, opens the day it books on in that salon's week, clears anything standing
// on that day, and puts the lead time back to the platform default. The assertions are not
// weaker for it - the test still proves a customer books a start more than a week out, and now
// also proves the stylist she picked is the one the booking records, on the screen and in the row
// the server saved.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn, openFirstSalon } = require("./helpers");
const { PrismaClient } = require("@prisma/client");

const db = new PrismaClient();
// a venue with a team, so the picker has someone to pick; no other spec books here
const SLUG = "dalida-beauty";
// past the first week, inside the 30-day window the booking screen shows
const DAY_INDEX = 12;
const OPEN_MIN = 10 * 60;
const CLOSE_MIN = 21 * 60;
// the lead time every salon starts with, so a salon left with a longer one cannot swallow the day
const PLATFORM_LEAD_MIN = 120;
const WEEK_MS = 7 * 86400000;

function partsIn(date, tz) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  });
  const get = (t) => fmt.formatToParts(date).find((p) => p.type === t)?.value ?? "";
  return { y: +get("year"), m: +get("month"), d: +get("day"), h: +get("hour") % 24, min: +get("minute") };
}
function utcFromZoned(tz, y, m, d, h, min) {
  const target = Date.UTC(y, m - 1, d, h, min);
  let ts = target;
  for (let i = 0; i < 3; i++) {
    const p = partsIn(new Date(ts), tz);
    const diff = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) - target;
    if (diff === 0) break;
    ts -= diff;
  }
  return new Date(ts);
}

test("a customer books a slot on a day past the first week and picks a stylist", async ({ page }) => {
  const salon = await db.salon.findFirst({ where: { slug: SLUG } });
  expect(salon, "the salon the test books at exists").toBeTruthy();
  const tz = salon.timezone ?? "Africa/Cairo";

  // the day the test books on, read the way the booking screen reads it: the salon's own clock
  const base = new Date(Date.now() + DAY_INDEX * 86400000);
  const p = partsIn(base, tz);
  const weekday = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  const dayStart = utcFromZoned(tz, p.y, p.m, p.d, 0, 0);
  const dayEnd = new Date(dayStart.getTime() + 86400000);

  // the stylist the test picks: a named one, not "any available"
  const team = await db.staffMember.findMany({ where: { salonId: salon.id, isActive: true }, orderBy: { sortOrder: "asc" } });
  expect(team.length, "the salon has a team to choose from").toBeGreaterThan(1);
  const wanted = team[1];

  const originalLead = salon.pendingCloseBeforeMin;
  const originalHours = await db.salonHours.findFirst({ where: { salonId: salon.id, weekday } });
  const timeOff = await db.salonTimeOff.findMany({ where: { salonId: salon.id, startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } } });
  // The only booking rows this test may touch are its own leftovers from an earlier run. A
  // seeded booking, or another customer's, is left exactly where it is, so the database comes
  // out of this spec the way it went in and the specs after it count the rows they expect.
  const me = await db.user.findFirst({ where: { phone: ACCOUNTS.customer }, select: { id: true } });
  expect(me, "the customer this test signs in as exists").toBeTruthy();
  const myLeftovers = await db.booking.findMany({
    where: { salonId: salon.id, customerId: me.id, status: { in: ["PENDING", "CONFIRMED"] }, startsAt: { gte: dayStart, lt: dayEnd } },
    select: { id: true },
  });
  // the booking this run makes, so the finally can take it back out again
  let createdId = null;

  try {
    // the precondition: that weekday is open in the salon's week, nothing is off that day, and
    // the lead time is the platform default rather than something a salon (or a crashed test) set
    await db.salonHours.upsert({
      where: { salonId_weekday: { salonId: salon.id, weekday } },
      create: { salonId: salon.id, weekday, openMin: OPEN_MIN, closeMin: CLOSE_MIN, closed: false },
      update: { openMin: OPEN_MIN, closeMin: CLOSE_MIN, closed: false },
    });
    if (timeOff.length) await db.salonTimeOff.deleteMany({ where: { id: { in: timeOff.map((o) => o.id) } } });
    if (myLeftovers.length) await db.booking.deleteMany({ where: { id: { in: myLeftovers.map((b) => b.id) } } });
    await db.salon.update({ where: { id: salon.id }, data: { pendingCloseBeforeMin: PLATFORM_LEAD_MIN } });

    await signIn(page, ACCOUNTS.customer);
    // a venue rather than a freelance stylist: her own place needs an address pin
    // the booking door itself, opened by URL: the salon page's link carries the service id it
    // was rendered with, and a cached page can hand over an id that no longer exists
    await page.goto(`/salon/${SLUG}/book`);
    await page.waitForURL(/\/book/);

    // the stylist, picked by name. Picking one clears the slot, so she comes first.
    const staff = page.locator("button:has(img[alt])");
    await expect(staff.nth(1), "the salon offers a stylist to pick").toBeVisible({ timeout: 20_000 });
    const picked = (await staff.nth(1).innerText()).split("\n")[0].trim();
    // the picker prints the stylist in the reader's language, so either stored name is the
    // right answer; the assertion is that the screen and the row agree with each other
    expect([wanted.name, wanted.nameEn].filter(Boolean), "the picker names the stylist the booking will carry").toContain(picked);
    await staff.nth(1).click();

    // the day: the chip the screen drew for it, not a date typed into the field
    const chip = page.locator(`button[data-day="${DAY_INDEX}"]`);
    await chip.first().waitFor({ timeout: 15_000 });
    await chip.first().click();
    await page.waitForTimeout(300); // the day is client-side state, not a navigation

    const slots = page.locator("div.grid.grid-cols-3 button");
    await expect(slots.first(), "a slot is offered on a day past the first week").toBeVisible({ timeout: 15_000 });
    await slots.first().click();

    // more than a week out, measured from now rather than trusted from the chip's index
    const startsAt = new Date(await page.locator('input[name="startsAt"]').inputValue());
    expect(startsAt.getTime() - Date.now(), "the start she is offered is more than a week away").toBeGreaterThan(WEEK_MS);

    const submit = page.getByRole("button", { name: /تأكيد الحجز/ }).first();
    await expect(submit).toBeEnabled();
    await submit.click();
    await page.waitForURL(/\/booking\//, { timeout: 30_000 });

    // the booking she lands on names the stylist she picked
    const lines = (await page.locator("body").innerText()).split("\n").map((l) => l.trim()).filter(Boolean);
    const at = lines.findIndex((l) => l === "الكوافيرة");
    expect(at, "the booking shows a stylist row").toBeGreaterThan(-1);
    expect(lines[at + 1], "the booking names the stylist the customer picked").toBe(picked);

    // and the row the server saved carries her id and a start more than a week out
    const bookingId = page.url().split("/booking/")[1].split(/[?#]/)[0];
    createdId = bookingId;
    const saved = await db.booking.findUnique({ where: { id: bookingId } });
    expect(saved, "the booking was saved").toBeTruthy();
    expect(saved.staffId, "the saved booking records the stylist she picked").toBe(wanted.id);
    expect(saved.startsAt.getTime() - Date.now(), "the saved start is more than a week out").toBeGreaterThan(WEEK_MS);
  } finally {
    // put the salon back exactly as it was found, and take this run's booking back out: it is
    // not seed data, and a spec that runs after this one should see the same rows it would
    // have seen without this file
    if (createdId) await db.booking.deleteMany({ where: { id: createdId } });
    await db.salon.update({ where: { id: salon.id }, data: { pendingCloseBeforeMin: originalLead } });
    if (originalHours) {
      await db.salonHours.update({
        where: { id: originalHours.id },
        data: { openMin: originalHours.openMin, closeMin: originalHours.closeMin, closed: originalHours.closed },
      });
    } else {
      await db.salonHours.deleteMany({ where: { salonId: salon.id, weekday } });
    }
    for (const o of timeOff) {
      await db.salonTimeOff.create({ data: { salonId: salon.id, startsAt: o.startsAt, endsAt: o.endsAt, reason: o.reason } });
    }
  }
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
