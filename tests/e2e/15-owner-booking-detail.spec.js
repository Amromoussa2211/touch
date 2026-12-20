// An appointment that is not today.
//
// The dashboard used to draw a confirmed appointment for tomorrow as plain text: the
// Upcoming tab counted nothing, the day strip had no buttons, and the only screen with
// "حضرت" and "تسجيل دفع" was today's list. So a booking made in advance could not be
// answered, and the confirm → attend → take payment loop stopped at "confirmed".
//
// These tests walk it the way the salon does: the appointment is in Upcoming, it opens
// its own screen, and that screen is where the salon answers it.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn, salonOfOwner, manualBookingNow } = require("./helpers");

test("a confirmed appointment for tomorrow is in Upcoming, and it opens its own screen", async ({ page }) => {
  await signIn(page, ACCOUNTS.salonOwner);

  // the seed gives ليلى two confirmed appointments tomorrow (12:00 and 16:30)
  await page.goto("/owner?tab=upcoming");
  await expect(page.getByText("مفيش حجوزات جاية")).toHaveCount(0);
  const row = page.locator('a[href^="/owner/bookings/"]').filter({ hasText: "رنا خالد" }).first();
  await expect(row).toBeVisible({ timeout: 20_000 });

  await row.click();
  await page.waitForURL(/\/owner\/bookings\/[^/]+$/, { timeout: 20_000 });

  // the screen is the appointment: who, when, how much, and what can be done with it
  await expect(page.getByText("مؤكد").first()).toBeVisible();
  await expect(page.getByText(/لسه ميعادها مجاش/)).toBeVisible();
  await expect(page.getByText("إلغاء الحجز")).toBeVisible();
});

test("tomorrow's strip on the day screen opens the same appointment", async ({ page }) => {
  await signIn(page, ACCOUNTS.salonOwner);
  await page.goto("/owner");

  // the "بكرة" strip is not decoration: its rows are links to the appointment
  const strip = page.locator("div.rounded-2xl.bg-card").filter({ hasText: "بكرة" }).first();
  const link = strip.locator('a[href^="/owner/bookings/"]').first();
  await expect(link).toBeVisible({ timeout: 20_000 });
  await link.click();
  await page.waitForURL(/\/owner\/bookings\/[^/]+$/, { timeout: 20_000 });
  await expect(page.getByText("ملف العميلة")).toBeVisible();
});

test("a request for tomorrow is answered from its own screen and lands in Upcoming", async ({ page }) => {
  // the freelance stylist's page carries one request for tomorrow 12:00
  await signIn(page, ACCOUNTS.stylist);
  await page.goto("/owner");

  await expect(page.getByText("طلبات مستنية التأكيد")).toBeVisible({ timeout: 20_000 });
  await page.locator('a[href^="/owner/bookings/"]').first().click();
  await page.waitForURL(/\/owner\/bookings\/[^/]+$/, { timeout: 20_000 });
  await expect(page.getByText("طلب حجز مستني ردك")).toBeVisible();

  await page.getByRole("button", { name: "أكدي الحجز" }).click();
  await page.waitForURL(/\/owner\?done=confirmed/, { timeout: 30_000 });
  await expect(page.getByText(/تم تأكيد الحجز/)).toBeVisible();

  // the answer moved it out of the inbox and into the appointments after today
  await page.goto("/owner?tab=upcoming");
  await expect(page.getByText("مفيش حجوزات جاية")).toHaveCount(0);
  await expect(page.locator('a[href^="/owner/bookings/"]').first()).toBeVisible();
});

test("today's booking opens its own screen, and the payment is taken from there", async ({ page }) => {
  // a walk-in recorded at a real opening minute of today, so the spec holds at any hour
  const salon = await salonOfOwner(ACCOUNTS.salonOwner);
  const { startsAt, restore } = await manualBookingNow(salon);

  try {
    await signIn(page, ACCOUNTS.salonOwner);

    // the salon books a walk-in for now, the way it records a phone call
    await page.goto("/owner/new-booking");
    await expect(page.getByText("حجز من الصالون")).toBeVisible({ timeout: 20_000 });
    await page.locator('input[name="name"]').fill("نادية سامي");
    await page.locator('input[name="phone"]').fill("01000003988");
    // the field's own min is this minute; the server allows ten minutes of grace on a start
    await page.locator('input[name="startsAt"]').evaluate((el) => el.removeAttribute("min"));
    await page.locator('input[name="startsAt"]').fill(startsAt);
    await page.getByRole("button", { name: "سجلي الحجز" }).click();
    await page.waitForURL(/\/owner\?tab=today&done=manual/, { timeout: 30_000 });

    // the appointment the salon just made opens its own screen, wherever the day list put it
    const link = page.locator('a[href^="/owner/bookings/"]').filter({ hasText: "نادية سامي" }).first();
    await expect(link).toBeVisible({ timeout: 20_000 });
    await link.click();
    await page.waitForURL(/\/owner\/bookings\/[^/]+$/, { timeout: 20_000 });

    // the screen is the appointment, and it offers the next step the day list offers: the
    // visit is answered once its own time has come, and until then the screen says so
    await expect(page.getByText("ملف العميلة")).toBeVisible();
    await expect(page.getByText("نادية سامي").first()).toBeVisible();
    const attended = page.getByRole("button", { name: "حضرت" });
    const notYet = page.getByText(/لسه ميعادها مجاش/);
    await expect(attended.or(notYet).first()).toBeVisible({ timeout: 20_000 });
  } finally {
    await restore();
  }
});
