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
const out: string[] = [];
for (const brand of ["violet", "pink", "mauve"]) {
  for (const theme of ["light", "dark"]) {
    await page.setCookie({ name: "touch_brand", value: brand, domain: "127.0.0.1", path: "/" });
    await page.setCookie({ name: "touch_theme", value: theme, domain: "127.0.0.1", path: "/" });
    await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
    await sleep(4400);
    const name = `brand-${brand}-${theme}`;
    await page.screenshot({ path: `/downloads/${name}.png`, fullPage: false });
    const accent = await page.evaluate(() => {
      const el = document.querySelector(".grad-rose") as HTMLElement | null;
      const btn = Array.from(document.querySelectorAll("a,button")).find((b) => b.className.includes("grad-rose")) as HTMLElement | undefined;
      return { brand: document.documentElement.dataset.brand, theme: document.documentElement.dataset.theme, gradient: btn ? getComputedStyle(btn).backgroundImage.slice(0, 80) : (el ? "found" : "none") };
    });
    out.push(`${name} ${JSON.stringify(accent)}`);
  }
}
// salon + booking in the strongest candidate (violet), both modes
for (const theme of ["light", "dark"]) {
  await page.setCookie({ name: "touch_brand", value: "violet", domain: "127.0.0.1", path: "/" });
  await page.setCookie({ name: "touch_theme", value: theme, domain: "127.0.0.1", path: "/" });
  for (const [path, tag] of [["/salon/layla-beauty", "salon"], [`/salon/layla-beauty/book?service=${salon!.services[0].id}`, "book"]] as const) {
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" });
    await sleep(4400);
    await page.screenshot({ path: `/downloads/brand-violet-${tag}-${theme}.png`, fullPage: false });
  }
}
console.log(out.join("\n"));
await browser.close();
await db.$disconnect();
