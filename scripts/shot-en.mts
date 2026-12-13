import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const db = new PrismaClient();
const customer = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu", "--lang=en-US"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const page = await browser.newPage();
await page.setCookie({ name: "touch_locale", value: "en", domain: "127.0.0.1", path: "/" });
async function login(phone: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null; if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
  await page.type('input[name="phone"]', phone, { delay: 20 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 30000 });
  const code = await page.evaluate(() => { const m = document.body.innerText.match(/(\d{6})/); return m ? m[1] : ""; });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code, { delay: 40 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2500);
}
await login(customer!.phone);
for (const [path, name] of [["/", "en-home"], ["/search?q=lashes", "en-search"], ["/salon/layla-beauty", "en-salon"]] as const) {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" });
  await sleep(4800);
  await page.screenshot({ path: `/downloads/${name}.png`, fullPage: false });
  const dir = await page.evaluate(() => document.documentElement.dir);
  const txt = await page.evaluate(() => document.body.innerText.slice(0, 220).replace(/\n/g, " | "));
  console.log(name, "dir=", dir, "::", txt);
}
await browser.close();
await db.$disconnect();
