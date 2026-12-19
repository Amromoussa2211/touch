import { chromium } from "playwright-core";
const BASE = "http://127.0.0.1:3109";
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
// owner statement in English
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 1300 }, deviceScaleFactor: 2 });
  await ctx.addCookies([{ name: "touch_locale", value: "en", url: BASE }]);
  const page = await ctx.newPage();
  await login(page, "01000001003");
  await page.goto(`${BASE}/owner/statement`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  await page.screenshot({ path: "/downloads/touch-statement-english.png", fullPage: true });
  console.log("statement:", (await page.locator("body").innerText()).replace(/\n+/g, " | ").slice(0, 700));
  await ctx.close();
}
// admin money in English
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 1300 }, deviceScaleFactor: 2 });
  await ctx.addCookies([{ name: "touch_locale", value: "en", url: BASE }]);
  const page = await ctx.newPage();
  await login(page, "01000000001");
  await page.goto(`${BASE}/admin/money`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  await page.screenshot({ path: "/downloads/touch-admin-money-english.png", fullPage: true });
  console.log("admin:", (await page.locator("body").innerText()).replace(/\n+/g, " | ").slice(0, 700));
  await ctx.close();
}
await browser.close();
