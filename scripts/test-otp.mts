/**
 * Item 4: the login code is random, six digits, short lived, tied to the phone,
 * rate limited per phone, dies after a few wrong tries - and in demo mode the code
 * shows in a labelled banner instead of being hardcoded.
 *
 *   npx tsx scripts/test-otp.mts
 */
import puppeteer, { type Page } from "puppeteer-core";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const db = new PrismaClient();
const PHONE = "01000000003";

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();

const send = async (phone: string) => {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
    if (i) {
      i.value = "";
      i.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await page.type('input[name="phone"]', phone, { delay: 30 });
  await sleep(300);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(1500);
};

const readDemoCode = (p: Page) =>
  p.evaluate(() => {
    const t = document.body.innerText;
    const m = t.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
    return m ? m[1] : null;
  });

const typeCode = async (code: string) => {
  const inputs = await page.$$('input[maxlength="1"]');
  for (let i = 0; i < inputs.length; i++) {
    await inputs[i].type(code[i], { delay: 20 });
  }
  await sleep(300);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2000);
};

// 1. a fresh code every time, six digits, not 1111
await send(PHONE);
const first = await readDemoCode(page);
await page.screenshot({ path: "/downloads/otp-demo-banner.png" });
console.log("1) code on screen:", first, "| six digits:", /^\d{6}$/.test(first ?? ""), "| not 1111:", first !== "1111");

const rows = await db.otpCode.findMany({ where: { phone: PHONE }, orderBy: { createdAt: "desc" }, take: 2 });
console.log(
  "1) db rows:",
  JSON.stringify(rows.map((r) => ({ code: r.code, attempts: r.attempts, expiresInMin: Math.round((r.expiresAt.getTime() - Date.now()) / 60000) }))),
);

// 2. wrong code is refused
await typeCode("000000");
console.log("2) wrong code ->", page.url().replace(BASE, ""), "| refused:", (await page.evaluate(() => document.body.innerText)).includes("الكود مش صح"));
const afterWrong = await db.otpCode.findFirst({ where: { phone: PHONE }, orderBy: { createdAt: "desc" } });
console.log("2) attempts on that code:", afterWrong?.attempts, "| still open:", !afterWrong?.consumed);

// 3. the right code signs in
await send(PHONE);
const second = await readDemoCode(page);
await typeCode(second!);
console.log("3) right code ->", page.url().replace(BASE, ""));

// 4. rate limit: a fourth send inside the window is refused
await page.evaluate(() => document.cookie.split(";").forEach((c) => (document.cookie = c.split("=")[0].trim() + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/")));
let last = "";
for (let i = 0; i < 4; i++) {
  await send(PHONE);
  last = page.url().replace(BASE, "");
}
console.log("4) after several sends ->", last, "| refused:", (await page.evaluate(() => document.body.innerText)).includes("استني ربع ساعة"));

await browser.close();
await db.$disconnect();
