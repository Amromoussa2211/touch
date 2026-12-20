// Small, shared helpers. Every test signs in the same way, the way a person does.
const { expect } = require("@playwright/test");

// The demo accounts seeded by prisma/seed.ts. `stylist` is an individual stylist,
// which the app models as the owner of her own one-woman salon.
const ACCOUNTS = {
  customer: "01000003001",
  customer2: "01000003002",
  admin: "01000000001",
  salonOwner: "01000001001",
  stylist: "01000001011",
};

/** the six digit boxes of the OTP screen, one digit each */
function otpBoxes(page) {
  return page.locator('input[inputmode="numeric"][maxlength="1"]');
}

/** the code demo mode prints in its own box on the OTP screen */
async function demoCode(page) {
  const text = await page.getByTestId("demo-otp").innerText();
  return text.replace(/\D/g, "").slice(0, 6);
}

/** put a code in the boxes one digit at a time, the way a person taps it in */
async function typeCode(page, code) {
  const boxes = otpBoxes(page);
  for (let i = 0; i < code.length; i++) await boxes.nth(i).fill(code[i]);
}

/** Sign in through the real OTP screen. The code is shown on the screen in demo mode. */
async function signIn(page, phone) {
  await page.goto("/login");
  await page.locator('input[name="phone"]').first().fill(phone);
  await page.locator('form button[type="submit"]').first().click();
  await page.waitForURL(/\/login\/otp/);
  const code = await demoCode(page);
  expect(code, "the demo OTP is printed on the OTP screen").toHaveLength(6);
  await typeCode(page, code);
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30_000 });
}

/** Sign out through the account screen, so the next test starts clean. */
async function signOut(page) {
  await page.context().clearCookies();
}

/** The first salon on the search screen; `query` narrows the list first. */
async function openFirstSalon(page, query = "/search") {
  await page.goto(query);
  const link = page.locator('a[href^="/salon/"]').first();
  await expect(link).toBeVisible({ timeout: 20_000 });
  await link.click();
  await page.waitForURL(/\/salon\//);
}

module.exports = { ACCOUNTS, demoCode, typeCode, signIn, signOut, openFirstSalon };

// ---------------------------------------------------------------------------
// A manual booking the salon records "now", at any hour of the day.
//
// The owner's form defaults to this minute, and the server refuses a start outside the salon's
// opening hours, so at 23:00 a spec that keeps the default has nowhere to land: that is how
// 12-visit-lifecycle and 15-owner-booking-detail went red on a late-evening CI run while the
// same commit was green an hour earlier. These helpers put the day in a state where "now" is a
// real opening minute - the salon's own hours for today widened to cover it, any time off that
// day lifted - and hand back the restore, so the spec puts the row back in its finally.
// ---------------------------------------------------------------------------
const { PrismaClient } = require("@prisma/client");
const db = new PrismaClient();

function partsIn(date, tz) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  });
  const get = (t) => fmt.formatToParts(date).find((p) => p.type === t)?.value ?? "";
  return { y: +get("year"), m: +get("month"), d: +get("day"), h: +get("hour") % 24, min: +get("minute") };
}

/** the salon an owner runs, by her login number */
async function salonOfOwner(phone) {
  const user = await db.user.findFirst({ where: { phone }, select: { id: true } });
  if (!user) throw new Error(`no user for ${phone}`);
  const salon = await db.salon.findFirst({ where: { ownerId: user.id } });
  if (!salon) throw new Error(`no salon owned by ${phone}`);
  return salon;
}

/**
 * Make "now" a bookable minute for this salon and return the value the form's startsAt field
 * takes, the current minute, so a payment can be recorded with the booking (the server refuses
 * to settle a start that is still in the future). The form's own `min` attribute is the current
 * minute too, and the spec lifts it before typing, because the server allows ten minutes of
 * grace on a start while the browser allows none. Call restore() in the finally.
 */
async function manualBookingNow(salon) {
  const tz = salon.timezone ?? "Africa/Cairo";
  // the current minute: never in the future, so a payment can be recorded with the booking
  const at = new Date();
  const p = partsIn(at, tz);
  const weekday = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  const dayStart = new Date(Date.UTC(p.y, p.m - 1, p.d) - 24 * 3600000);
  const dayEnd = new Date(Date.UTC(p.y, p.m - 1, p.d) + 48 * 3600000);

  const originalHours = await db.salonHours.findFirst({ where: { salonId: salon.id, weekday } });
  const timeOff = await db.salonTimeOff.findMany({
    where: { salonId: salon.id, startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } },
  });

  await db.salonHours.upsert({
    where: { salonId_weekday: { salonId: salon.id, weekday } },
    create: { salonId: salon.id, weekday, openMin: 0, closeMin: 23 * 60 + 59, closed: false },
    update: { openMin: 0, closeMin: 23 * 60 + 59, closed: false },
  });
  if (timeOff.length) await db.salonTimeOff.deleteMany({ where: { id: { in: timeOff.map((o) => o.id) } } });

  const startsAt = `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}T${String(p.h).padStart(2, "0")}:${String(p.min).padStart(2, "0")}`;

  const restore = async () => {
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
  };
  return { startsAt, restore };
}

module.exports = { ACCOUNTS, demoCode, typeCode, signIn, signOut, openFirstSalon, db, salonOfOwner, manualBookingNow };
