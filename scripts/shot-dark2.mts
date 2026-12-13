import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const customer = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
const salon = await db.salon.findFirst({ where: { slug: "layla-beauty" }, include: { services: true } });
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu", "--lang=ar-EG"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const page = await browser.newPage();
async function login(phone: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null; if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
  await page.type('input[name="phone"]', phone, { delay: 12 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 30000 });
  const code = await page.evaluate(() => { const m = document.body.innerText.match(/(\d{6})/); return m ? m[1] : ""; });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code, { delay: 25 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2200);
}
await login(customer!.phone);
await page.setCookie({ name: "touch_theme", value: "dark", domain: "127.0.0.1", path: "/" });
const routes: [string, string][] = [
  ["/salon/layla-beauty", "dark-salon"],
  [`/salon/layla-beauty/book?service=${salon!.services[0].id}`, "dark-book"],
  ["/login/otp", "dark-otp"],
  ["/map", "dark-map"],
];
for (const [path, name] of routes) {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" });
  await sleep(4600);
  await page.screenshot({ path: `/downloads/${name}.png`, fullPage: false });
  const bad = await page.evaluate(() => {
    // any element still painting a near-white background in dark mode is a token we missed
    const out: string[] = [];
    document.querySelectorAll<HTMLElement>("div,section,span,li,a").forEach((el) => {
      const bg = getComputedStyle(el).backgroundColor;
      const m = bg.match(/rgba?\((\d+), (\d+), (\d+)/);
      if (m && +m[1] > 235 && +m[2] > 235 && +m[3] > 235 && el.getBoundingClientRect().width > 80) {
        const cls = (el.className || "").toString().slice(0, 60);
        if (!out.includes(cls)) out.push(cls);
      }
    });
    return out.slice(0, 6);
  });
  console.log(name, "white blocks:", bad.length, bad);
}
await browser.close();
await db.$disconnect();
