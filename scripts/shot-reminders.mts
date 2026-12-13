/**
 * Screenshots for item 6: the reminder queue as the customer and as the salon owner.
 *   npx tsx scripts/shot-reminders.mts
 */
import puppeteer, { type Page } from "puppeteer-core";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();

async function login(phone: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await sleep(1500);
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
  await page.waitForSelector('input[maxlength="1"]', { timeout: 25000 });
  const code = await page.evaluate(() => {
    const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
    return m ? m[1] : "";
  });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code, { delay: 90 });
  await sleep(300);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2200);
}

const logout = async (p: Page) => {
  for (const c of await p.cookies()) await p.deleteCookie(c);
};

await login("01000000003");
await page.goto(`${BASE}/reminders`, { waitUntil: "networkidle0" });
await sleep(1500);
const cust = await page.evaluate(() => document.body.innerText.replace(/\n+/g, " | ").slice(0, 400));
console.log("customer /reminders:", cust);
await page.screenshot({ path: "/downloads/reminders-customer.png" });
await logout(page);

await login("0100000002");
await page.goto(`${BASE}/reminders`, { waitUntil: "networkidle0" });
await sleep(1500);
const owner = await page.evaluate(() => document.body.innerText.replace(/\n+/g, " | ").slice(0, 300));
console.log("owner /reminders:", owner);
await page.screenshot({ path: "/downloads/reminders-owner.png" });

await browser.close();
