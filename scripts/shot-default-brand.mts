import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const customer = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu", "--lang=ar-EG"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
// a brand-new profile: no touch_brand, no touch_theme cookies at all
const page = await browser.newPage();
await page.goto(`${BASE}/login`, { waitUntil: "networkidle2" });
await sleep(1200);
const loginBrand = await page.evaluate(() => ({ brand: document.documentElement.dataset.brand, rose: getComputedStyle(document.documentElement).getPropertyValue("--color-rose").trim(), theme: document.documentElement.dataset.theme }));
await page.screenshot({ path: "/downloads/default-brand-login-light.png" });
await page.evaluate(() => { const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null; if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
await page.type('input[name="phone"]', customer!.phone, { delay: 12 });
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 30000 });
const code = await page.evaluate(() => { const m = document.body.innerText.match(/(\d{6})/); return m ? m[1] : ""; });
await page.focus('input[maxlength="1"]');
await page.keyboard.type(code, { delay: 25 });
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(2200);
const out: string[] = [`login ${JSON.stringify(loginBrand)}`];
for (const theme of ["light", "dark"]) {
  await page.setCookie({ name: "touch_theme", value: theme, domain: "127.0.0.1", path: "/" });
  await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
  await sleep(4400);
  await page.screenshot({ path: `/downloads/default-brand-home-${theme}.png` });
  const s = await page.evaluate(() => ({ brand: document.documentElement.dataset.brand, theme: document.documentElement.dataset.theme, rose: getComputedStyle(document.documentElement).getPropertyValue("--color-rose").trim(), cookies: document.cookie }));
  out.push(`home ${theme} ${JSON.stringify(s)}`);
}
console.log(out.join("\n"));
await browser.close();
await db.$disconnect();
