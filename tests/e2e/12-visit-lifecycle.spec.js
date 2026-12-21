// The end of a visit, and the salon's own bookings.
//
// A confirmed appointment used to belong to nobody once its time passed: nothing closed
// it, so it never earned a stamp, a commission or a review. These tests walk the answer
// the salon gives on the day ("فات ميعادها" → حضرت → record the payment) and the booking
// the salon makes itself for a phone call or a walk-in.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn, salonOfOwner, manualBookingNow } = require("./helpers");

// the seed leaves one request nobody answered, yesterday at 14:00, for this customer
const MISSED_CUSTOMER = "دينا سمير";

test("a passed appointment is answered from فات ميعادها and goes on to the payment screen", async ({ page }) => {
  await signIn(page, ACCOUNTS.salonOwner);
  await page.goto("/owner");

  // the section is the salon's own list of appointments whose time is behind it
  await expect(page.getByText("فات ميعادها")).toBeVisible({ timeout: 20_000 });
  const row = page.locator("div.rounded-xl.bg-card").filter({ hasText: MISSED_CUSTOMER }).first();
  await expect(row).toBeVisible();

  // both answers are offered, side by side
  await expect(row.getByRole("button", { name: "حضرت" })).toBeVisible();
  await expect(row.getByRole("button", { name: "مجتش" })).toBeVisible();

  await row.getByRole("button", { name: "حضرت" }).click();

  // she came: the visit is on the record, and the money is the next thing
  await page.waitForURL(/\/owner\/customers\/[^/]+\/pay\?booking=/, { timeout: 30_000 });
  await expect(page.getByText(/اتسجل إنها حضرت/)).toBeVisible();
  await expect(page.getByText("الإجمالي المستحق")).toBeVisible();

  await page.getByRole("button", { name: /تم استلام/ }).click();
  await page.waitForURL(/\/owner\/customers\/[^/?]+\?paid=1/, { timeout: 30_000 });
  await expect(page.getByText(/تم تسجيل الدفع/)).toBeVisible();
});

test("the salon records its own booking, paid by card, and it shows in the day", async ({ page }) => {
  // the start is a real opening minute of today, whatever the hour the suite runs at: the
  // form's own default ("this minute") is refused once the salon has closed
  const salon = await salonOfOwner(ACCOUNTS.salonOwner);
  const { startsAt, restore } = await manualBookingNow(salon);

  try {
    await signIn(page, ACCOUNTS.salonOwner);
    await page.goto("/owner/new-booking");

    await expect(page.getByText("حجز من الصالون")).toBeVisible({ timeout: 20_000 });

    await page.locator('input[name="name"]').fill("منى فتحي");
    await page.locator('input[name="phone"]').fill("01000003999");
    // the service keeps its default; the time is now, one minute behind, inside opening hours
    // the field's own min is this minute; the server allows ten minutes of grace on a start
    await page.locator('input[name="startsAt"]').evaluate((el) => el.removeAttribute("min"));
    await page.locator('input[name="startsAt"]').fill(startsAt);
    await page.getByRole("button", { name: "كارت", exact: true }).click();
    await page.getByRole("button", { name: "سجلي الحجز" }).click();

    await page.waitForURL(/\/owner\?tab=today&done=manual/, { timeout: 30_000 });
    await expect(page.getByText(/الحجز اتسجل/)).toBeVisible();

    // it is in the salon's own day, and it says who made it
    const card = page.locator("div.rounded-2xl.bg-card").filter({ hasText: "منى فتحي" }).first();
    await expect(card).toBeVisible({ timeout: 20_000 });
    await expect(card.getByText("من الصالون")).toBeVisible();
  } finally {
    await restore();
  }
});

test("the client finds the salon's booking in her own list", async ({ page }) => {
  await signIn(page, "01000003999");
  await page.goto("/bookings");

  // her list says who made it, without her having to open it
  await expect(page.getByText("سجّله الصالون").first()).toBeVisible({ timeout: 20_000 });

  // the booking screen says who made it, and offers no request message to send
  await page.locator('a[href^="/booking/"]').first().click();
  await page.waitForURL(/\/booking\/[^/]+$/, { timeout: 20_000 });
  await expect(page.getByText("حجز من الصالون")).toBeVisible();
  await expect(page.getByText("رسالة الطلب للصالون")).toHaveCount(0);
});
