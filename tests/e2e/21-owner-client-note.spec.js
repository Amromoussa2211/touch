// The owner's note on a client.
//
// The salon writes what a client likes and what she is allergic to, and reads it back on the
// next visit. The save used to post and redirect to `?saved=1`, which the page never read: the
// screen jumped to the top with nothing on it, an empty box saved nothing, and a write that
// failed said nothing either — so a note that did not save looked exactly like one that did.
//
// These tests walk the save the way the salon does and then reload the page, because "it
// looked saved" is not the same as "it is saved".
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");

/** open the first client on the owner's list and return the client file's URL */
async function openFirstClient(page) {
  await page.goto("/owner/customers");
  const row = page.locator('a[href^="/owner/customers/"]').first();
  await expect(row).toBeVisible({ timeout: 20_000 });
  await row.click();
  await page.waitForURL(/\/owner\/customers\/[^/]+$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "ملف العميلة" })).toBeVisible();
}

test("a note typed on a client is saved, said so on the screen, and still there after a reload", async ({ page }) => {
  await signIn(page, ACCOUNTS.salonOwner);
  await openFirstClient(page);

  // a note no seed row carries, so finding it afterwards is proof the save wrote it
  const note = `ملاحظة اختبار ${Date.now()} — حساسية من الأمونيا`;
  const box = page.locator('textarea[name="text"]');
  await box.fill(note);
  await page.getByRole("button", { name: "حفظ الملاحظة" }).click();

  // the screen answers: it does not navigate away and leave her guessing
  await expect(page.getByTestId("note-saved")).toContainText("الملاحظة اتحفظت", { timeout: 20_000 });
  await expect(page).toHaveURL(/\/owner\/customers\/[^/?]+$/);

  // and the row is really in the database: a fresh load of the page reads it back
  await page.reload();
  await expect(page.locator('textarea[name="text"]')).toHaveValue(note, { timeout: 20_000 });
});

test("an empty note is refused with a message instead of saving nothing", async ({ page }) => {
  await signIn(page, ACCOUNTS.salonOwner);
  await openFirstClient(page);

  const box = page.locator('textarea[name="text"]');
  const before = await box.inputValue();
  await box.fill("   ");
  await page.getByRole("button", { name: "حفظ الملاحظة" }).click();

  await expect(page.getByTestId("note-error")).toContainText("اكتبي الملاحظة الأول", { timeout: 20_000 });

  // the words she did not save are not lost, and the stored note is untouched
  await page.reload();
  await expect(page.locator('textarea[name="text"]')).toHaveValue(before, { timeout: 20_000 });
});
