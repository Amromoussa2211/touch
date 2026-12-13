import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const salon = await db.salon.findFirst({ where: { slug: "layla-beauty" } });
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu", "--lang=ar-EG"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const page = await browser.newPage();
async function login(phone: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null; if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
  await page.type('input[name="phone"]', phone, { delay: 15 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 30000 });
  const code = await page.evaluate(() => { const m = document.body.innerText.match(/(\d{6})/); return m ? m[1] : ""; });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code, { delay: 30 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2200);
}
await login("01000000001");
await page.goto(`${BASE}/admin/salons/${salon!.id}`, { waitUntil: "networkidle2" });
await sleep(4200);
await page.screenshot({ path: "/downloads/admin-salon-state.png", fullPage: false });
const box = await page.evaluate(() => {
  const btns = Array.from(document.querySelectorAll("button")).filter((b) => ["إخفاء من البحث", "إظهار في البحث", "إيقاف مؤقت", "رجّعيه للعمل"].includes((b.textContent ?? "").trim()));
  return btns.map((b) => { const r = b.getBoundingClientRect(); return { t: (b.textContent ?? "").trim(), h: Math.round(r.height), w: Math.round(r.width) }; });
});
// toggle hide from this page, confirm the db + the list
const hideBefore = (await db.salon.findUnique({ where: { id: salon!.id }, select: { hiddenFromSearch: true } }))!.hiddenFromSearch;
await page.evaluate(() => { const b = Array.from(document.querySelectorAll("button")).find((x) => ["إخفاء من البحث", "إظهار في البحث"].includes((x.textContent ?? "").trim())) as HTMLElement; b?.click(); });
await sleep(3500);
const hideAfter = (await db.salon.findUnique({ where: { id: salon!.id }, select: { hiddenFromSearch: true } }))!.hiddenFromSearch;
await page.screenshot({ path: "/downloads/admin-salon-state-2.png", fullPage: false });
console.log(JSON.stringify({ buttons: box, hideBefore, hideAfter, changed: hideBefore !== hideAfter }, null, 2));
await browser.close();
await db.$disconnect();
