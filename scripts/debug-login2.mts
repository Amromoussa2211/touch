import puppeteer from "puppeteer-core";

const BASE = "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--lang=ar-EG"],
  defaultViewport: { width: 540, height: 960, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await sleep(1500);
await page.evaluate(() => {
  const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
  if (i) {
    i.value = "";
    i.dispatchEvent(new Event("input", { bubbles: true }));
  }
});
await page.type('input[name="phone"]', "01000000003", { delay: 30 });
await sleep(400);
console.log("typed:", await page.evaluate(() => (document.querySelector('input[name="phone"]') as HTMLInputElement | null)?.value));
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(3500);
console.log("url:", page.url());
console.log("body:", (await page.evaluate(() => document.body.innerText)).replace(/\n+/g, " | ").slice(0, 300));
await browser.close();
