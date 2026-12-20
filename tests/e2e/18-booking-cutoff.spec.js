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
const TZ = "Africa/Cairo";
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

test.describe.configure({ mode: "serial" });

test("a start the screen offers is never one the server is about to refuse", async ({ page }) => {
  const salon = await db.salon.findFirst({ where: { slug: SLUG } });
  expect(salon, "the salon the test books at exists").toBeTruthy();
  const original = salon.pendingCloseBeforeMin;
  try {
    // put the lead time so the next start on the grid stops being bookable in ~20-60s:
    // the exact window the audit hit, where the screen offered a time with no life left
    const now = new Date();
    const probe = new Date(now.getTime() + (LEAD_MIN + STEP_MIN) * 60000);
    const pp = partsIn(probe, TZ);
    const gridMin = Math.ceil((pp.h * 60 + pp.min) / STEP_MIN) * STEP_MIN;
    const boundary = utcFromZoned(TZ, pp.y, pp.m, pp.d, Math.floor(gridMin / 60), gridMin % STEP_MIN);
    const lead = Math.floor((boundary.getTime() - now.getTime()) / 60000) - 1;
    expect(lead, "the setup lead leaves the boundary a little life").toBeGreaterThan(LEAD_MIN);
    await db.salon.update({ where: { id: salon.id }, data: { pendingCloseBeforeMin: lead } });

    await signIn(page, ACCOUNTS.customer);
    await page.goto(`/salon/${SLUG}/book`);
    await page.waitForURL(/\/book/);
    const grid = page.locator("div.grid.grid-cols-3 button");
    await grid.first().waitFor({ timeout: 15000 });
    const offered = (await grid.allInnerTexts()).map((t) => t.trim()).filter(Boolean);
    const boundaryLabel = clockIn(boundary, TZ);

    expect(offered, "the boundary start is not offered while it is about to expire").not.toContain(boundaryLabel);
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
