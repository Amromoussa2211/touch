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

async function shot(route, locale, theme, file, scrollTo, mode = "viewport") {
  await page.setCookie({ name: "touch_theme", value: theme, domain: "127.0.0.1", path: "/" });
  await page.setCookie({ name: "touch_locale", value: locale, domain: "127.0.0.1", path: "/" });
  await page.goto("http://127.0.0.1:3100" + route, { waitUntil: "networkidle2" });
  await sleep(4200);
  if (scrollTo) {
    const el = await page.$(scrollTo);
    if (el) await el.evaluate((n) => n.scrollIntoView({ block: "center" }));
    await sleep(700);
  }
  if (mode === "bottom") { await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(900); }
  await page.screenshot({ path: file, captureBeyondViewport: false });
  const info = await page.evaluate(() => {
    const bar = document.querySelector("form > div.sticky");
    const sum = [...document.querySelectorAll("div")].find(d => d.textContent?.trim().startsWith("Total") || d.textContent?.trim().startsWith("الإجمالي"));
    const b = bar?.getBoundingClientRect(); const s = sum?.getBoundingClientRect();
    return { barTop: b?.top, barH: b?.height, sumBottom: s?.bottom, overlap: b && s ? Math.max(0, Math.round(s.bottom - b.top)) : null, dir: document.documentElement.dir };
  });
  console.log(file, JSON.stringify(info));
}
await shot("/salon/orchid-spa", "en", "light", "/downloads/fix-team-en.png", null);
await shot("/salon/orchid-spa/book", "en", "light", "/downloads/fix-book-en.png", null, "bottom");
await shot("/salon/orchid-spa", "ar", "light", "/downloads/fix-team-ar.png", null);
await shot("/salon/orchid-spa/book", "ar", "light", "/downloads/fix-book-ar.png", null, "bottom");
await b.close(); await db.$disconnect();
