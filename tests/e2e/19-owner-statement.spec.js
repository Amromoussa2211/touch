// The owner's statement: the money figure on her home screen is not a dead number.
//
// Before this, /owner printed "this month's revenue" and nothing else: no way in, no
// breakdown, and the only statement on the site was buried at the bottom of the
// subscription page, so an owner reading her own dashboard had one number and no way to
// learn what it was made of.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");

/** the amount inside "8,450 ج.م", in piasters, so two figures can be compared */
async function amountOf(locator) {
  const text = await locator.innerText();
  const digits = text.replace(/[^\d.,]/g, "").replace(/,/g, "");
  return Math.round(Number(digits) * 100);
}

test("the owner's money figure opens a statement that adds up", async ({ page }) => {
  await signIn(page, ACCOUNTS.salonOwner);
  await page.goto("/owner");

  // the revenue figure on the home screen is a way in, not a dead end
  const revenueTile = page.getByTestId("owner-revenue");
  await expect(revenueTile).toBeVisible();
  const homeRevenue = await amountOf(revenueTile);

  // and the month's three places are named on the home screen itself
  await expect(page.locator("body")).toContainText(/في إيدك|In your hand/);
  await expect(page.locator("body")).toContainText(/كشف حساب|Statement/);

  await page.goto("/owner/statement");
  await expect(page).toHaveURL(/\/owner\/statement/);

  // the same figure, on the statement, under its own name
  const statementRevenue = await amountOf(page.getByTestId("statement-revenue"));
  expect(statementRevenue, "the home figure and the statement agree").toBe(homeRevenue);

  // the arithmetic the owner could not see before: booked = revenue + still to come,
  // and revenue = what was collected + what is still unrecorded
  const booked = await amountOf(page.getByTestId("statement-booked-value"));
  const upcoming = await amountOf(page.getByTestId("statement-upcoming"));
  const paid = await amountOf(page.getByTestId("statement-paid"));
  const unpaid = await amountOf(page.getByTestId("statement-unpaid"));
  expect(booked, "booked = revenue so far + still to come").toBe(statementRevenue + upcoming);
  expect(statementRevenue, "revenue = collected + still unrecorded").toBe(paid + unpaid);

  // every block is on the screen, each line with what stands behind it
  await expect(page.locator("body")).toContainText(/حجوزات الشهر/);
  await expect(page.locator("body")).toContainText(/نفس الرقم اللي في لوحتك/);
  await expect(page.locator("body")).toContainText(/حصّلته بنفسك/);
  await expect(page.locator("body")).toContainText(/مستحق عليك للمنصة/);
  await expect(page.getByTestId("statement-line-bookingsCash")).toBeVisible();
  await expect(page.getByTestId("statement-line-bookingsCard")).toBeVisible();
  await expect(page.getByTestId("statement-line-subscription")).toBeVisible();
  await expect(page.getByTestId("statement-line-commission")).toBeVisible();
  // the commission is not one anonymous number: the visits behind it are listed
  await expect(page.locator("body")).toContainText(/كل بند في اللي عليك/);

  // the total in her hand is its own lines added: cash + card + shop cash at the door
  const cash = await amountOf(page.getByTestId("statement-line-bookingsCash"));
  const card = await amountOf(page.getByTestId("statement-line-bookingsCard"));
  const shopCash = await amountOf(page.getByTestId("statement-line-shopCod"));
  const inHand = await amountOf(page.getByTestId("statement-block-collected"));
  expect(inHand, "in your hand = cash + card + shop cash").toBe(cash + card + shopCash);
});

test("the statement reads in English too", async ({ page, context }) => {
  await context.addCookies([{ name: "touch_locale", value: "en", domain: "127.0.0.1", path: "/" }]);
  await signIn(page, ACCOUNTS.salonOwner);
  await page.goto("/owner/statement");
  await expect(page.locator("body")).toContainText(/This month's bookings/);
  await expect(page.locator("body")).toContainText(/the same figure as your home screen/);
  await expect(page.locator("body")).toContainText(/You collected it yourself/);
  await expect(page.locator("body")).toContainText(/Owed by you to Touch/);
  // no Arabic heading left untranslated on this screen
  await expect(page.locator("body")).not.toContainText("حجوزات الشهر");
});
