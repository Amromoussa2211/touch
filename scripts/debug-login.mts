import puppeteer from "puppeteer-core";

const BASE = "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const ctx = await browser.createBrowserContext();
const page = await ctx.newPage();
await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
page.setDefaultNavigationTimeout(60000);
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await sleep(1500);
console.log("url:", page.url());
console.log("inputs:", await page.evaluate(() => [...document.querySelectorAll("input")].map((i) => `${i.name}|${i.type}|${i.maxLength}`)));
console.log("buttons:", await page.evaluate(() => [...document.querySelectorAll("button")].map((b) => `${b.type}|${(b.textContent || "").trim().slice(0, 20)}`)));
await page.evaluate(() => {
  const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
  if (i) {
    i.value = "";
    i.dispatchEvent(new Event("input", { bubbles: true }));
  }
});
await page.type('input[name="phone"]', "0100000003", { delay: 40 });
await sleep(500);
console.log("typed:", await page.evaluate(() => (document.querySelector('input[name="phone"]') as HTMLInputElement | null)?.value));
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(4000);
console.log("url after:", page.url());
console.log("body:", (await page.evaluate(() => document.body.innerText)).replace(/\n+/g, " | ").slice(0, 400));
await page.screenshot({ path: "/downloads/debug-login.png" });
await browser.close();
