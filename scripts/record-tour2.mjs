import puppeteer from "puppeteer-core";
import fs from "node:fs";
const BASE = "http://127.0.0.1:3100";
const OUT = "/tmp/rec";
const TAIL = Number(process.env.TAIL || 1.2);
const DUR = [11.92, 8.84, 10.60, 5.88, 5.20, 10.32, 4.72, 5.20, 4.12, 11.24, 6.04, 4.36];
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new",
  args: ["--no-sandbox","--disable-gpu","--hide-scrollbars"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const page = await browser.newPage();

async function login(phone) {
  await page.goto(BASE + "/login", { waitUntil: "networkidle0" });
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]'); if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
  await page.type('input[name="phone"]', phone, { delay: 5 });
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 25000 });
  const code = await page.evaluate(() => document.body.innerText.match(/(\d{6})/)?.[1] ?? "");
  await page.focus('input[maxlength="1"]'); await page.keyboard.type(code, { delay: 12 });
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await sleep(2000);
  return await page.cookies();
}
const jars = {};
jars.customer = await login("01000002001");
jars.owner = await login("01000001001");
jars.admin = await login("01000000001");
jars.shopper = await login("01000002008");
console.log("jars ready", Object.keys(jars).map(k => k + ":" + jars[k].length).join(" "));

async function use(role, locale = "ar", mode = "light") {
  await page.deleteCookie(...(await page.cookies()));
  await page.setCookie(...jars[role]);
  await page.setCookie({ name: "touch_locale", value: locale, domain: "127.0.0.1", path: "/" });
  await page.setCookie({ name: "touch_theme", value: mode, domain: "127.0.0.1", path: "/" });
}
const go = async (route, wait = 2400) => { await page.goto(BASE + route, { waitUntil: "domcontentloaded" }); await sleep(wait); };
const scrollTo = async (y, ms = 900) => { await page.evaluate((y) => window.scrollTo({ top: y, behavior: "smooth" }), y); await sleep(ms); };

let capturing = true, idx = 0; const stamps = []; const t0 = Date.now();
const client = await page.createCDPSession();
client.on("Page.screencastFrame", async (f) => {
  const i2 = idx++;
  try { fs.writeFileSync(`${OUT}/f${String(i2).padStart(5, "0")}.jpg`, Buffer.from(f.data, "base64")); stamps.push((Date.now() - t0) / 1000); } catch {}
  try { await client.send("Page.screencastFrameAck", { sessionId: f.sessionId }); } catch {}
});
await client.send("Page.startScreencast", { format: "jpeg", quality: 85, maxWidth: 780, maxHeight: 1688, everyNthFrame: 1 });

const scenes = [
  async () => { await use("customer", "ar", "light"); await go("/", 2200); await scrollTo(340, 1200); await go("/search", 1800); await scrollTo(220, 1100); },
  async () => { await go("/salon/layla-beauty", 2600); await sleep(900); const c = await page.$('[role="button"][aria-label]'); if (c) await c.click(); await sleep(1400); },
  async () => { await go("/salon/layla-beauty/book", 2400); await scrollTo(420, 1300); await scrollTo(760, 1300); await scrollTo(300, 900); },
  async () => { await use("shopper", "ar", "light"); await go("/shop", 1800); await scrollTo(180, 900); await go("/shop/cmxl18n680alkfqknvnxo9tta", 1700); },
  async () => { await use("shopper", "ar", "light"); await go("/orders", 2400); },
  async () => { await use("customer", "ar", "light"); await go("/bookings", 2400); await scrollTo(300, 1300); },
  async () => { await go("/account", 2200); await scrollTo(150, 1000); },
  async () => { await use("customer", "en", "light"); await go("/", 2400); await scrollTo(180, 1100); },
  async () => { await use("customer", "ar", "dark"); await go("/", 2400); await scrollTo(160, 1000); },
  async () => { await use("owner", "ar", "light"); await go("/owner", 2200); await scrollTo(230, 800); await go("/owner/offers/new", 1900); const n = await page.$('input[name="title"]'); if (n) { await n.click(); await n.type("خصم ٢٠٪ على المانيكير", { delay: 30 }); } await sleep(500); await use("customer", "ar", "light"); await go("/salon/layla-beauty", 2000); const c = await page.$('[role="button"][aria-label]'); if (c) await c.click(); await sleep(800); },
  async () => { await use("admin", "ar", "light"); await go("/admin", 2400); await scrollTo(200, 1100); },
  async () => { await use("customer", "ar", "light"); await go("/account", 2200); },
];

for (let i = 0; i < scenes.length; i++) {
  const start = Date.now();
  try { await scenes[i](); } catch (e) { console.log("scene", i + 1, "error", String(e).slice(0, 70)); }
  const actionDone = (Date.now() - start) / 1000;
  console.log("  action done at", actionDone.toFixed(2), "clip", DUR[i]);
  const target = (DUR[i] + TAIL) * 1000;
  const left = target - (Date.now() - start);
  if (left > 0) await sleep(left);
  console.log("scene", i + 1, "target", ((DUR[i] + TAIL)).toFixed(2), "actual", ((Date.now() - start) / 1000).toFixed(2));
}
await sleep(300);
await client.send("Page.stopScreencast");
fs.writeFileSync(`${OUT}/meta.json`, JSON.stringify({ stamps, frames: idx, t0 }));
console.log("frames", idx, "elapsed", ((Date.now() - t0) / 1000).toFixed(1));
await browser.close();
