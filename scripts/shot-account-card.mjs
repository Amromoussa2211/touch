import puppeteer from "puppeteer-core";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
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
for (const [w, locale, theme, file] of [[390,"en","light","/downloads/acct-card-390-en.png"],[360,"en","light","/downloads/acct-card-360-en.png"],[390,"ar","light","/downloads/acct-card-390-ar.png"],[390,"en","dark","/downloads/acct-card-390-dark.png"],[360,"ar","dark","/downloads/acct-card-360-ar-dark.png"]]) {
  await page.setViewport({ width: w, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await page.setCookie({ name: "touch_locale", value: locale, domain: "127.0.0.1", path: "/" });
  await page.setCookie({ name: "touch_theme", value: theme, domain: "127.0.0.1", path: "/" });
  await page.goto("http://127.0.0.1:3100/account", { waitUntil: "networkidle2" });
  await sleep(4000);
  const box = await page.evaluate(() => {
    const card = [...document.querySelectorAll("div")].find(d => /Your next booking|حجزك القادم/.test(d.textContent || "") && d.className.includes("rounded-2xl"));
    if (!card) return null;
    const tile = card.querySelector("div.rounded-xl");
    const name = card.querySelector("div.truncate");
    const r = (e) => e ? e.getBoundingClientRect() : null;
    const t = r(tile), n = r(name), c = r(card);
    return { cardW: Math.round(c.width), tileW: Math.round(t.width), tileH: Math.round(t.height), nameLeft: Math.round(n.left), tileRight: Math.round(t.right), gap: Math.round(n.left - t.right), scrollW: card.scrollWidth, clientW: card.clientWidth };
  });
  console.log(file, JSON.stringify(box));
  await page.screenshot({ path: file, captureBeyondViewport: false });
}
await b.close();
