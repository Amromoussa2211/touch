import puppeteer from "puppeteer-core";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu"], defaultViewport: { width: 360, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const page = await b.newPage();
await page.goto("http://127.0.0.1:3100/login", { waitUntil: "networkidle0" });
await page.evaluate(() => { const i = document.querySelector('input[name="phone"]'); if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
await page.type('input[name="phone"]', "01000002001", { delay: 10 });
await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 20000 });
const code = await page.evaluate(() => document.body.innerText.match(/(\d{6})/)?.[1] ?? "");
await page.focus('input[maxlength="1"]'); await page.keyboard.type(code, { delay: 20 });
await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
await sleep(2500);
for (const [route, locale, file] of [["/bookings","en","/downloads/dates-bookings-360-en.png"],["/bookings","ar","/downloads/dates-bookings-360-ar.png"],["/","en","/downloads/dates-home-360-en.png"]]) {
  await page.setCookie({ name: "touch_locale", value: locale, domain: "127.0.0.1", path: "/" });
  await page.setCookie({ name: "touch_theme", value: "light", domain: "127.0.0.1", path: "/" });
  await page.goto("http://127.0.0.1:3100" + route, { waitUntil: "networkidle2" });
  await sleep(4200);
  const ov = await page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll("div,span,b")) {
      if (el.children.length) continue;
      const r = el.getBoundingClientRect();
      if (!r.width) continue;
      if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow === "visible") bad.push((el.textContent||"").trim().slice(0,30));
    }
    return bad.slice(0, 6);
  });
  console.log(file, "overflowing text nodes:", JSON.stringify(ov));
  await page.screenshot({ path: file, captureBeyondViewport: false });
}
await b.close();
