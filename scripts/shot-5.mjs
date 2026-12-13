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
// freelancer card: front (specialty chips + bio) then back (type + home-service chips)
await page.goto("http://127.0.0.1:3100/salon/nour-freelance", { waitUntil: "networkidle2" });
await sleep(4200);
await page.screenshot({ path: "/downloads/en-stylist-front.png", captureBeyondViewport: false });
const card = await page.$('[role="button"][aria-label*="Flip"]');
if (card) { await card.tap(); await sleep(1000); await page.screenshot({ path: "/downloads/en-stylist-back.png", captureBeyondViewport: false }); }
const txt = await page.evaluate(() => document.body.innerText.slice(0, 400).replace(/\n+/g, " | "));
console.log("stylist:", txt);
// booking: service note in English
await page.goto("http://127.0.0.1:3100/salon/layla-beauty/book", { waitUntil: "networkidle2" });
await sleep(4200);
const bt = await page.evaluate(() => document.body.innerText.slice(0, 320).replace(/\n+/g, " | "));
console.log("book:", bt);
await page.screenshot({ path: "/downloads/en-book-notes.png", captureBeyondViewport: false });
await b.close(); await db.$disconnect();
