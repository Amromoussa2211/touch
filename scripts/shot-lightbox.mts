import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const customer = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
const product = await db.product.findFirst({ where: { stock: { gt: 0 } }, orderBy: { sortOrder: "asc" } });
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu", "--lang=ar-EG"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const page = await browser.newPage();
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await page.evaluate(() => { const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null; if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
await page.type('input[name="phone"]', customer!.phone, { delay: 12 });
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 30000 });
const code = await page.evaluate(() => { const m = document.body.innerText.match(/(\d{6})/); return m ? m[1] : ""; });
await page.focus('input[maxlength="1"]');
await page.keyboard.type(code, { delay: 22 });
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(2200);

const out: string[] = [];
// 1) free stylist: work photos strip -> lightbox
await page.goto(`${BASE}/salon/nour-freelance`, { waitUntil: "networkidle2" });
await sleep(4400);
await page.screenshot({ path: "/downloads/lightbox-stylist-page.png" });
const thumbs = await page.$$('button[aria-label="تكبير الصورة"]');
out.push(`hero buttons=${thumbs.length}`);
// scroll to the work strip and tap the second thumb
const strip = await page.$$('div.flex.gap-2.overflow-x-auto button');
out.push(`strip buttons=${strip.length}`);
if (strip.length > 2) {
  await strip[2].click();
  await sleep(900);
  await page.screenshot({ path: "/downloads/lightbox-stylist-open.png" });
  const info = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    return { open: !!d, counter: d?.textContent?.match(/\d+\s*\/\s*\d+/)?.[0] ?? "", imgs: d?.querySelectorAll("img").length ?? 0 };
  });
  out.push(`stylist lightbox ${JSON.stringify(info)}`);
  // next
  const next = await page.$('[role="dialog"] button[aria-label="اللي بعدها"]');
  if (next) { await next.click(); await sleep(600); }
  const counter2 = await page.evaluate(() => document.querySelector('[role="dialog"]')?.textContent?.match(/\d+\s*\/\s*\d+/)?.[0] ?? "");
  out.push(`after next: ${counter2}`);
  await page.keyboard.press("Escape");
  await sleep(400);
  out.push(`closed=${!(await page.$('[role="dialog"]'))}`);
}
// 2) dark mode lightbox
await page.setCookie({ name: "touch_theme", value: "dark", domain: "127.0.0.1", path: "/" });
await page.goto(`${BASE}/salon/nour-freelance`, { waitUntil: "networkidle2" });
await sleep(4400);
const strip2 = await page.$$('div.flex.gap-2.overflow-x-auto button');
if (strip2.length > 1) {
  await strip2[1].click();
  await sleep(800);
  await page.screenshot({ path: "/downloads/lightbox-stylist-dark.png" });
}
await page.setCookie({ name: "touch_theme", value: "light", domain: "127.0.0.1", path: "/" });
// 3) product photo lightbox
await page.goto(`${BASE}/shop/${product!.id}`, { waitUntil: "networkidle2" });
await sleep(2000);
const hero = await page.$('button[aria-label="تكبير الصورة"]');
if (hero) {
  await hero.click();
  await sleep(700);
  await page.screenshot({ path: "/downloads/lightbox-product.png" });
  out.push(`product lightbox=${!!(await page.$('[role="dialog"]'))}`);
}
console.log(out.join("\n"));
await browser.close();
await db.$disconnect();
