import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const BASE = "http://127.0.0.1:3100";
const customer = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
const slug = (await db.salon.findFirst({ where: { slug: "orchid-spa" } }))?.slug ?? (await db.salon.findFirst()).slug;
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu","--lang=ar-EG"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const page = await b.newPage();
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await page.evaluate(() => { const i = document.querySelector('input[name="phone"]'); if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
await page.type('input[name="phone"]', customer.phone, { delay: 10 });
await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
try { await page.waitForSelector('input[maxlength="1"]', { timeout: 20000 }); } catch (e) { console.log("no otp. text:", (await page.evaluate(()=>document.body.innerText)).slice(0,400)); await b.close(); await db.$disconnect(); process.exit(1); }
const code = await page.evaluate(() => document.body.innerText.match(/(\d{6})/)?.[1] ?? "");
await page.focus('input[maxlength="1"]');
await page.keyboard.type(code, { delay: 20 });
await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
await sleep(2500);
console.log("logged in", page.url());

async function shot(path, theme, f1, f2, locale = "ar") {
  await page.setCookie({ name: "touch_theme", value: theme, domain: "127.0.0.1", path: "/" });
  await page.setCookie({ name: "touch_locale", value: locale, domain: "127.0.0.1", path: "/" });
  await page.goto(BASE + path, { waitUntil: "networkidle2" });
  await sleep(4200);
  const card = await page.$('[role="button"][aria-label*="اقلب"], [role="button"][aria-label*="Flip"], [role="button"][aria-label*="flip"]');
  if (!card) { console.log("NO CARD", path); return; }
  await card.evaluate(el => el.scrollIntoView({ block: "center" }));
  await sleep(700);
  const box = await card.boundingBox();
  const h0 = await page.evaluate(() => document.body.scrollHeight);
  const clip = { x: 0, y: Math.max(0, box.y - 70), width: 390, height: Math.min(844, box.height + 150) };
  await page.screenshot({ path: f1, clip });
  await card.tap();
  await sleep(1000);
  const h1 = await page.evaluate(() => document.body.scrollHeight);
  await page.screenshot({ path: f2, clip });
  console.log(path, theme, "card", Math.round(box.width) + "x" + Math.round(box.height), "pageH", h0, "->", h1);
}
await shot(`/salon/${slug}`, "light", "/downloads/fA.png", "/downloads/fB.png");
await shot(`/salon/${slug}`, "light", "/downloads/fA-en.png", "/downloads/fB-en.png", "en");
await shot(`/salon/${slug}`, "dark", "/downloads/fA-dark.png", "/downloads/fB-dark.png", "ar");
await b.close(); await db.$disconnect();
