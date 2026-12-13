import puppeteer from "puppeteer-core";

const BASE = "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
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
await page.type('input[name="phone"]', "01000000001", { delay: 30 });
await sleep(400);
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(3500);
const code = await page.evaluate(() => {
  const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
  return m ? m[1] : "";
});
console.log("admin login url:", page.url().replace(BASE, ""), "| code:", code);
await page.focus('input[maxlength="1"]');
await page.keyboard.type(code, { delay: 90 });
await sleep(400);
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(2500);

await page.goto(`${BASE}/admin`, { waitUntil: "networkidle0" });
await sleep(1500);
console.log("admin text:", (await page.evaluate(() => document.body.innerText)).replace(/\n+/g, " | ").slice(0, 700));
await page.screenshot({ path: "/downloads/admin-test-mode.png" });

await page.goto(`${BASE}/admin/commissions`, { waitUntil: "networkidle0" });
await sleep(1200);
console.log("commissions text:", (await page.evaluate(() => document.body.innerText)).replace(/\n+/g, " | ").slice(0, 400));
await page.screenshot({ path: "/downloads/admin-commissions.png" });

await browser.close();
