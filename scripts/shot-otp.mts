/**
 * A clean screenshot of the OTP screen with the demo banner (after the splash overlay is gone).
 *   npx tsx scripts/shot-otp.mts
 */
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await sleep(2500);
await page.evaluate(() => {
  const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
  if (i) {
    i.value = "";
    i.dispatchEvent(new Event("input", { bubbles: true }));
  }
});
await page.type('input[name="phone"]', "01012345671", { delay: 30 });
await sleep(300);
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 25000 });
await sleep(3500); // let the page transition finish
const code = await page.evaluate(() => {
  const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
  return m ? m[1] : null;
});
console.log("code on screen:", code);
await page.screenshot({ path: "/downloads/otp-demo-banner.png" });
await browser.close();
