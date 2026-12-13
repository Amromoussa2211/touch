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
await page.evaluate(() => {
  const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
  if (i) {
    i.value = "";
    i.dispatchEvent(new Event("input", { bubbles: true }));
  }
});
await page.type('input[name="phone"]', "01122334455", { delay: 30 });
await sleep(300);
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 25000 });
await page.focus('input[maxlength="1"]');
await page.keyboard.type("1111", { delay: 100 });
await sleep(300);
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(2000);
await page.goto(`${BASE}/owner`, { waitUntil: "networkidle0" });
await sleep(1000);
const html = await page.content();
const text = await page.evaluate(() => document.body.innerText);
console.log("today tab: الدور الرابع in html:", html.includes("الدور الرابع"), "| فيلا ٣ in html:", html.includes("فيلا ٣"));
await page.goto(`${BASE}/owner?tab=upcoming`, { waitUntil: "networkidle0" });
await sleep(800);
const html2 = await page.content();
console.log("upcoming tab: فيلا ٣ in html:", html2.includes("فيلا ٣"));
await page.screenshot({ path: "/downloads/owner-address.png" });
await browser.close();
