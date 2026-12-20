// The booking screen and the server must agree on what is still bookable.
//
// A start stops being bookable a lead time before it (the salon's pending-close window,
// at least 30 minutes), and the screen used to offer the start that sat right on that
// line: it was gone seconds later, so a customer who took a minute to fill the form was
// refused with "too soon" and lost everything she had chosen. The screen now keeps one
// slot step of grace, and a refusal comes back with her choices still on the form.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn, openFirstSalon } = require("./helpers");
const { PrismaClient } = require("@prisma/client");

const db = new PrismaClient();
const SLUG = "layla-beauty";
const STEP_MIN = 30;
const LEAD_MIN = 30;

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
function clockIn(date, tz) {
  const p = partsIn(date, tz);
  const h12 = p.h % 12 === 0 ? 12 : p.h % 12;
  return `${h12}:${String(p.min).padStart(2, "0")} ${p.h < 12 ? "ص" : "م"}`;
}
/** "10 م" / "22:00" -> minutes from midnight, the way src/lib/hours.ts reads the salon's close */
function parseCloseMinute(text) {
  const s = (text ?? "").trim();
  const clock = /^(\d{1,2}):(\d{2})$/.exec(s);
  if (clock) return Math.min(24 * 60, Number(clock[1]) * 60 + Number(clock[2]));
  const m = /^(\d{1,2})\s*(ص|م|am|pm)?/i.exec(s);
  if (!m) return 22 * 60;
  let h = Number(m[1]);
  const pm = (m[2] ?? "م").toLowerCase() === "م" || (m[2] ?? "").toLowerCase() === "pm";
  if (pm && h < 12) h += 12;
  if (!pm && h === 12) h = 0;
  if (h <= 0 || h > 24) return 22 * 60;
  return h * 60;
}

test.describe.configure({ mode: "serial" });

test("a start the screen offers is never one the server is about to refuse", async ({ page }) => {
  const salon = await db.salon.findFirst({ where: { slug: SLUG } });
  expect(salon, "the salon the test books at exists").toBeTruthy();
  const original = salon.pendingCloseBeforeMin;
  const tz = salon.timezone ?? "Africa/Cairo";

  // The week the booking engine uses: the salon's own rows, or the default week for the days
  // it never set (10:00 to the close it already had). Mirrors src/lib/hours.ts.
  const rows = await db.salonHours.findMany({ where: { salonId: salon.id } });
  const week = Array.from({ length: 7 }, (_, weekday) => ({ weekday, openMin: 600, closeMin: Math.max(60, parseCloseMinute(salon.openUntil)), closed: false }));
  for (const r of rows) if (r.weekday >= 0 && r.weekday < 7) week[r.weekday] = { weekday: r.weekday, openMin: r.openMin, closeMin: r.closeMin, closed: r.closed };

  try {
    // The boundary is the second start of the next open day, not "an hour from now on today".
    // On today it late in the evening lands on the day's last start: nothing is left behind it
    // to assert against, and the setup itself runs out of minutes. That is what made CI red at
    // 19:28 and green on the same commit at 18:26. A future day always has starts after the
    // boundary, and its lead is always hours, at any hour the suite runs.
    const now = new Date();
    let target = null;
    for (let d = 1; d <= 7 && !target; d++) {
      const p = partsIn(new Date(now.getTime() + d * 86400000), tz);
      const weekday = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
      const day = week[weekday];
      // room for the boundary and at least one start after it, with a long service in mind
      if (!day || day.closed || day.closeMin - day.openMin < 4 * 60) continue;
      const at = (min) => utcFromZoned(tz, p.y, p.m, p.d, Math.floor(min / 60), min % 60);
      target = {
        dayIndex: d,
        boundary: at(day.openMin + STEP_MIN),
        boundaryLabel: clockIn(at(day.openMin + STEP_MIN), tz),
        firstLabel: clockIn(at(day.openMin), tz),
      };
    }
    expect(target, "a day in the salon's window is open with room to book").toBeTruthy();

    const lead = Math.floor((target.boundary.getTime() - now.getTime()) / 60000) - 1;
    expect(lead, "the boundary is still an hour or more away").toBeGreaterThan(LEAD_MIN);
    await db.salon.update({ where: { id: salon.id }, data: { pendingCloseBeforeMin: lead } });

    await signIn(page, ACCOUNTS.customer);
    await page.goto(`/salon/${SLUG}/book`);
    await page.waitForURL(/\/book/);
    const grid = page.locator("div.grid.grid-cols-3 button");
    const chip = page.locator(`button[data-day="${target.dayIndex}"]`);
    await chip.first().waitFor({ timeout: 15000 });
    await chip.first().click();
    await page.waitForTimeout(300); // the day is client-side state, not a navigation
    const offered = (await grid.allInnerTexts()).map((t) => t.trim()).filter(Boolean);
    expect(offered.length, "the day still offers times").toBeGreaterThan(0);

    expect(offered, "the boundary start is not offered while it is about to expire").not.toContain(target.boundaryLabel);
    expect(offered, "the start before the boundary is not offered either").not.toContain(target.firstLabel);
    expect(offered.length, "the day still offers times after it").toBeGreaterThan(0);

    // and the first time it does offer still has a full slot step of life in it
    await grid.first().click();
    const firstIso = await page.locator('input[name="startsAt"]').inputValue();
    const lifeMin = (new Date(firstIso).getTime() - lead * 60000 - Date.now()) / 60000;
    expect(lifeMin, "an offered start stays bookable while the form is filled in").toBeGreaterThan(STEP_MIN - 2);
  } finally {
    await db.salon.update({ where: { id: salon.id }, data: { pendingCloseBeforeMin: original } });
  }
});

test("a refused booking comes back with the service and the stylist still chosen", async ({ page }) => {
  const salon = await db.salon.findFirst({ where: { slug: SLUG } });
  const services = await db.service.findMany({ where: { salonId: salon.id, isActive: true }, orderBy: { sortOrder: "asc" } });
  const staff = await db.staffMember.findMany({ where: { salonId: salon.id, isActive: true }, orderBy: { sortOrder: "asc" } });
  await db.rateLimit.deleteMany({});

  await signIn(page, ACCOUNTS.customer2);
  await page.goto(`/salon/${SLUG}/book`);
  await page.waitForURL(/\/book/);

  // her choices: a service that is not the first one and a named stylist
  await page.getByRole("button", { name: new RegExp(services[1].name.slice(0, 12)) }).first().click();
  const staffButtons = page.locator("button:has(img[alt])");
  if ((await staffButtons.count()) > 1) await staffButtons.nth(1).click();
  const grid = page.locator("div.grid.grid-cols-3 button");
  // a day that still has a free start, the same way the screen offers one: late in the evening
  // today has none left, and the salon's row can still be inside the server's 60s cache from
  // the test above, which holds a long lead time
  for (let d = 0; d < 7; d++) {
    const chip = page.locator(`button[data-day="${d}"]`);
    if ((await chip.count()) === 0) break;
    await chip.first().click();
    await page.waitForTimeout(250);
    if ((await grid.count()) > 0) break;
  }
  await grid.first().click();
  await page.waitForTimeout(300);

  const summary = () =>
    page.evaluate(() => {
      const cards = [...document.querySelectorAll("div.rounded-2xl.bg-card.p-3.shadow-soft")];
      return cards.length ? cards[cards.length - 1].innerText : "";
    });
  await expect.poll(summary).toContain(services[1].name);

  // a form left open too long: the time it holds is inside the salon's lead window
  await page.locator('input[name="startsAt"]').evaluate((el, v) => { el.value = v; }, new Date(Date.now() + 5 * 60000).toISOString());
  await page.getByRole("button", { name: /تأكيد الحجز/ }).first().click();
  await page.waitForURL(/error=/, { timeout: 30000 });
  await page.locator('input[name="serviceId"]').waitFor({ state: "attached", timeout: 20000 });
  await page.waitForTimeout(400);

  expect(page.url(), "the refusal says the time was too close").toContain("error=late");
  const after = await summary();
  expect(after, "the service she chose is still chosen").toContain(services[1].name);
  if (staff.length > 1) expect(after, "the stylist she chose is still chosen").toContain(staff[1].name);
  // the time itself is gone, so it is not left looking chosen
  await expect(page.getByRole("button", { name: /تأكيد الحجز/ }).first()).toBeDisabled();
  await expect(page.locator("div.bg-dangersoft").first()).toContainText("قرب خلاص");
});
