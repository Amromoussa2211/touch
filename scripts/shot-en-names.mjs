import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const c = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const page = await b.newPage();
await page.goto("http://127.0.0.1:3100/login", { waitUntil: "networkidle0" });
await page.evaluate(() => { const i = document.querySelector('input[name="phone"]'); if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
await page.type('input[name="phone"]', c.phone, { delay: 10 });
await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 20000 });
const code = await page.evaluate(() => document.body.innerText.match(/(\d{6})/)?.[1] ?? "");
await page.focus('input[maxlength="1"]'); await page.keyboard.type(code, { delay: 20 });
await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
await sleep(2500);
await page.setCookie({ name: "touch_locale", value: "en", domain: "127.0.0.1", path: "/" });
await page.setCookie({ name: "touch_theme", value: "light", domain: "127.0.0.1", path: "/" });
for (const [slug, file] of [["venue-11","/downloads/en-venue.png"],["lamsa-riyadh","/downloads/en-riyadh.png"]]) {
  await page.goto("http://127.0.0.1:3100/salon/" + slug, { waitUntil: "networkidle2" });
  await sleep(4200);
  const card = await page.$('[role="button"][aria-label*="Flip"]');
  if (card) { await card.tap(); await sleep(900); }
  await page.screenshot({ path: file, captureBeyondViewport: false });
  const txt = await page.evaluate(() => document.body.innerText.slice(0, 220).replace(/\n+/g, " | "));
  const tel = await page.evaluate(() => [...document.querySelectorAll('a[href^="tel:"]')].map(a => a.getAttribute("href")));
  console.log(slug, "tel", tel, "text", txt);
}
await b.close(); await db.$disconnect();
