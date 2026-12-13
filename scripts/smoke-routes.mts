import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const customer = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
const admin = await db.user.findFirst({ where: { role: "SUPER_ADMIN" } });
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true } });
async function login(page: any, phone: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null; if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
  await page.type('input[name="phone"]', phone, { delay: 12 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 30000 });
  const code = await page.evaluate(() => { const m = document.body.innerText.match(/(\d{6})/); return m ? m[1] : ""; });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code, { delay: 20 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2000);
}
const page = await browser.newPage();
await login(page, customer!.phone);
const rows: string[] = [];
for (const path of ["/", "/search?q=شعر", "/bookings", "/favorites", "/account", "/salon/layla-beauty", "/notifications"]) {
  const r = await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" });
  const txt = await page.evaluate(() => document.body.innerText.length);
  rows.push(`${path} ${r?.status()} chars=${txt}`);
}
await login(page, admin!.phone);
for (const path of ["/admin", "/admin/salons", "/admin/bookings"]) {
  const r = await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" });
  const txt = await page.evaluate(() => document.body.innerText.length);
  rows.push(`ADMIN ${path} ${r?.status()} chars=${txt}`);
}
console.log(rows.join("\n"));
await browser.close();
await db.$disconnect();
