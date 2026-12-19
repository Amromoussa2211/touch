// The subscription: one MRR number, and the same label everywhere it is printed.
const { test, expect } = require("@playwright/test");
const { ACCOUNTS, signIn } = require("./helpers");

/** the sentence that explains the MRR, e.g. "39 اشتراك نشط × 499 ج.م" */
const LABEL = /(\d+)\s*اشتراك نشط\s*×\s*([\d.]+)\s*ج\.م/;

test("the subscription list prints an MRR whose label multiplies to the number", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  await page.goto("/admin/subscriptions");
  await expect(page.locator("body")).toContainText(/اشتراك شهري متكرر/, { timeout: 20_000 });
  const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  const m = text.match(LABEL);
  expect(m, "the MRR label says what it counts and at what price").not.toBeNull();
  const amount = Number(m[1]) * Number(m[2]);
  expect(text, `${m[1]} × ${m[2]} must be the amount beside it`).toContain(String(amount));
});

test("the platform home and the subscription list show the same MRR", async ({ page }) => {
  await signIn(page, ACCOUNTS.admin);
  const mrrOf = async (path) => {
    await page.goto(path);
    await expect(page.locator("body")).toContainText(/اشتراك شهري متكرر/, { timeout: 20_000 });
    const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
    const m = text.match(LABEL);
    expect(m, `the MRR label is on ${path}`).not.toBeNull();
    return `${m[1]} × ${m[2]} = ${Number(m[1]) * Number(m[2])}`;
  };
  const home = await mrrOf("/admin");
  const list = await mrrOf("/admin/subscriptions");
  expect(list).toBe(home);
});
