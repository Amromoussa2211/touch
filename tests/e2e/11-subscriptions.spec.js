// The subscription: one MRR number, and the same label everywhere it is printed.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");

/** the sentence that explains the MRR, e.g. "39 اشتراك نشط × 499 ج.م" (either figure may be grouped) */
const LABEL = /([\d.,]+)\s*اشتراك نشط\s*×\s*([\d.,]+)\s*ج\.م/;

/** "19,461.5" -> 19461.5: the page groups thousands, the arithmetic does not */
const num = (s) => Number(String(s).replace(/[,\u066C\u060C\u00A0\u202F]/g, ""));

/** the text with every thousands separator stripped, so a grouped figure still matches its digits */
const ungrouped = (s) => String(s).replace(/(\d)[,\u066C\u060C\u00A0\u202F](?=\d{3}(?!\d))/g, "$1");

test("the subscription list prints an MRR whose label multiplies to the number", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  await page.goto("/admin/subscriptions");
  await expect(page.locator("body")).toContainText(/اشتراك شهري متكرر/, { timeout: 20_000 });
  const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  const m = text.match(LABEL);
  expect(m, "the MRR label says what it counts and at what price").not.toBeNull();
  const amount = num(m[1]) * num(m[2]);
  expect(ungrouped(text), `${m[1]} × ${m[2]} must be the amount beside it`).toContain(String(amount));
});

test("the platform home and the subscription list show the same MRR", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  const mrrOf = async (path) => {
    await page.goto(path);
    await expect(page.locator("body")).toContainText(/اشتراك شهري متكرر/, { timeout: 20_000 });
    const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
    const m = text.match(LABEL);
    expect(m, `the MRR label is on ${path}`).not.toBeNull();
    return `${num(m[1])} × ${num(m[2])} = ${num(m[1]) * num(m[2])}`;
  };
  const home = await mrrOf("/admin");
  const list = await mrrOf("/admin/subscriptions");
  expect(list).toBe(home);
});
