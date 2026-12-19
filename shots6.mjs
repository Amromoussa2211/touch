import { chromium } from "playwright-core";
const BASE = "http://127.0.0.1:3110";
async function login(page, phone) {
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('input[name="phone"]', { timeout: 30000 });
  await page.fill('input[name="phone"]', phone);
  await page.press('input[name="phone"]', "Enter");
  await page.waitForURL(/\/login\/otp/, { timeout: 20000 });
  await page.waitForSelector('[data-testid="demo-otp"]', { timeout: 20000 });
  const code = (await page.locator('[data-testid="demo-otp"]').innerText()).replace(/[^\d]/g, "");
  await page.locator('input[inputmode="numeric"]').first().click();
  await page.keyboard.type(code, { delay: 60 });
  await page.waitForURL((u) => !/\/login/.test(u.pathname), { timeout: 25000 }).catch(() => {});
  await page.waitForLoadState("networkidle").catch(() => {});
}
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 1300 }, deviceScaleFactor: 2 });
  await ctx.addCookies([{ name: "touch_locale", value: "en", url: BASE }]);
  const page = await ctx.newPage();
  await login(page, "01000001003");
  await page.goto(`${BASE}/owner/statement`, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  await page.screenshot({ path: "/downloads/touch-statement-english.png", fullPage: false });
  console.log("header:", (await page.locator("body").innerText()).split("\n").slice(0, 3).join(" | "));
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 900 }, deviceScaleFactor: 2 });
  await ctx.addCookies([{ name: "touch_locale", value: "en", url: BASE }]);
  const page = await ctx.newPage();
  await login(page, "01000000001");
  await page.goto(`${BASE}/admin/money`, { waitUntil: "networkidle" });
  await page.waitForTimeout(600);
  const result = page.locator('text=The result').first().locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
  await result.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await result.screenshot({ path: "/downloads/touch-admin-result-english.png" });
  console.log("result:", (await result.innerText()).replace(/\n+/g, " | "));
  await ctx.close();
}
await browser.close();
