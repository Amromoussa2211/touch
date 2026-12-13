import puppeteer from "puppeteer-core";
import { execSync } from "node:child_process";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const DB = "postgresql://touch:touch@127.0.0.1:5433/touch";
const LONG = "Layla Beauty Salon and Spa Downtown Branch";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu"] });
const page = await b.newPage();
await page.setViewport({ width: 360, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto("http://127.0.0.1:3100/login", { waitUntil: "networkidle0" });
await page.evaluate(() => { const i = document.querySelector('input[name="phone"]'); if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
await page.type('input[name="phone"]', "01000002001", { delay: 10 });
await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 20000 });
const code = await page.evaluate(() => document.body.innerText.match(/(\d{6})/)?.[1] ?? "");
await page.focus('input[maxlength="1"]'); await page.keyboard.type(code, { delay: 20 });
await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
await sleep(2500);

async function shot(route, locale, theme, w, file, tag) {
  await page.setViewport({ width: w, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.setCookie({ name: "touch_locale", value: locale, domain: "127.0.0.1", path: "/" });
  await page.setCookie({ name: "touch_theme", value: theme, domain: "127.0.0.1", path: "/" });
  await page.goto("http://127.0.0.1:3100" + route, { waitUntil: "networkidle2" });
  await sleep(4200);
  const info = await page.evaluate(() => {
    const doc = document.documentElement;
    const rows = [];
    for (const el of document.querySelectorAll("div,span,b")) {
      if (el.children.length) continue;
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow === "visible") rows.push((el.textContent||"").trim().slice(0,28));
    }
    return { scrollW: doc.scrollWidth, clientW: doc.clientWidth, overflowing: rows.slice(0,6) };
  });
  console.log(tag, JSON.stringify(info));
  await page.screenshot({ path: file, captureBeyondViewport: false });
}

// phase 1: normal data
await shot("/bookings", "en", "light", 360, "/downloads/dates3-bookings-360-en.png", "bookings360en");
await shot("/bookings", "ar", "light", 360, "/downloads/dates3-bookings-360-ar.png", "bookings360ar");
await shot("/bookings", "en", "light", 390, "/downloads/dates3-bookings-390-en.png", "bookings390en");

// phase 2: long salon name, then restore
try {
  execSync(`psql '${DB}' -c "update \\"Salon\\" set \\"nameEn\\" = '${LONG}' where slug='layla-beauty';"`, { stdio: "pipe" });
  await shot("/account", "en", "light", 390, "/downloads/dates3-longname-account-390-en.png", "longname-account390");
  await shot("/account", "en", "light", 360, "/downloads/dates3-longname-account-360-en.png", "longname-account360");
  await shot("/bookings", "en", "light", 360, "/downloads/dates3-longname-bookings-360-en.png", "longname-bookings360");
} finally {
  execSync(`psql '${DB}' -c "update \\"Salon\\" set \\"nameEn\\" = 'Layla Beauty Salon' where slug='layla-beauty';"`, { stdio: "pipe" });
  const back = execSync(`psql '${DB}' -tAc "select \\"nameEn\\" from \\"Salon\\" where slug='layla-beauty';"`).toString().trim();
  console.log("restored nameEn =", JSON.stringify(back));
}
await b.close();
