import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const customer = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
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
for (const [slug, tag] of [["nour-freelance", "makeup"], ["mona-hair", "hair"], ["shaimaa-nails", "nails"]] as const) {
  await page.goto(`${BASE}/salon/${slug}`, { waitUntil: "networkidle2" });
  await sleep(4400);
  await page.evaluate(() => window.scrollTo(0, 470));
  await sleep(600);
  await page.screenshot({ path: `/downloads/spec-${tag}.png` });
  console.log(tag, "shot");
}
await browser.close();
await db.$disconnect();
