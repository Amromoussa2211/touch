import puppeteer from "puppeteer-core";
import fs from "node:fs";
const BASE = "http://127.0.0.1:3100";
const OUT = "/tmp/frames";
const DUR = process.env.SCENE_SECONDS ? JSON.parse(process.env.SCENE_SECONDS) : null;
const ONLY = process.env.ONLY ? Number(process.env.ONLY) : 0;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new",
  args: ["--no-sandbox","--disable-gpu","--hide-scrollbars","--force-device-scale-factor=2"],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const page = await browser.newPage();

async function login(phone) {
  await page.goto(BASE + "/login", { waitUntil: "networkidle0" });
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]'); if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
  await page.type('input[name="phone"]', phone, { delay: 8 });
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 25000 });
  const code = await page.evaluate(() => document.body.innerText.match(/(\d{6})/)?.[1] ?? "");
  await page.focus('input[maxlength="1"]'); await page.keyboard.type(code, { delay: 15 });
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await sleep(2200);
}
async function theme(locale, mode) {
  await page.setCookie({ name: "touch_locale", value: locale, domain: "127.0.0.1", path: "/" });
  await page.setCookie({ name: "touch_theme", value: mode, domain: "127.0.0.1", path: "/" });
}
async function go(route, wait = 4200) { await page.goto(BASE + route, { waitUntil: "networkidle2" }); await sleep(wait); }
async function scroll(y, ms = 1400) { await page.evaluate((y) => window.scrollTo({ top: y, behavior: "smooth" }), y); await sleep(ms); }

await login("01000002001");

// scene list: [locale, theme, fn, seconds]
const SCENES = [
  ["ar","dark", async () => { await go("/"); await scroll(0,1200); }, 14],
  ["ar","dark", async () => { await go("/search"); await scroll(260,1600); }, 13],
  ["ar","dark", async () => { await go("/salon/layla-beauty"); await sleep(1200); const f = await page.$('[data-flip], button:has(svg)'); if (f) {} }, 13],
  ["ar","dark", async () => { await go("/salon/layla-beauty/book"); await scroll(400,1600); }, 16],
  ["ar","dark", async () => { await go("/shop"); await scroll(200,1200); }, 10],
  ["ar","dark", async () => { await go("/shop/cmxl18n680alkfqknvnxo9tta"); await scroll(120,1200); }, 8],
  ["ar","dark", async () => { await go("/orders"); }, 7],
  ["ar","dark", async () => { await go("/bookings"); await scroll(200,1600); }, 13],
  ["ar","dark", async () => { await go("/account"); await scroll(220,1400); }, 10],
  ["en","light", async () => { await go("/"); await scroll(140,1200); }, 9],
  ["ar","light", async () => { await go("/"); }, 7],
  ["ar","light", async () => { await login("01000001001"); await go("/owner"); }, 8],
  ["ar","light", async () => { await go("/owner/offers/new"); }, 10],
  ["ar","light", async () => { await login("01000000001"); await go("/admin"); await scroll(160,1200); }, 11],
];

const client = await page.createCDPSession();
let i = 0; const stamps = [];
client.on("Page.screencastFrame", async (f) => {
  const idx = i++;
  fs.writeFileSync(`${OUT}/f${String(idx).padStart(5,"0")}.jpg`, Buffer.from(f.data, "base64"));
  stamps.push(f.metadata.timestamp);
  try { await client.send("Page.screencastFrameAck", { sessionId: f.sessionId }); } catch {}
});

let lastLocale = null, lastTheme = null;
const run = ONLY ? SCENES.slice(ONLY - 1, ONLY) : SCENES;
// set theme/locale before starting capture
await theme(run[0][0], run[0][1]);
await go("/");
await client.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });
const t0 = Date.now();
for (const [locale, mode, fn, secs] of run) {
  if (locale !== lastLocale || mode !== lastTheme) { await theme(locale, mode); lastLocale = locale; lastTheme = mode; }
  const start = Date.now();
  try { await fn(); } catch (e) { console.log("scene error", String(e).slice(0,60)); }
  const left = secs * 1000 - (Date.now() - start);
  if (left > 0) await sleep(left);
  console.log("scene done", locale, mode, secs + "s", "elapsed", Math.round((Date.now() - t0) / 1000));
}
await sleep(400);
await client.send("Page.stopScreencast");
fs.writeFileSync("/tmp/frames/meta.json", JSON.stringify({ stamps, total: i }));
console.log("frames:", i);
await browser.close();
