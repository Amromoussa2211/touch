/**
 * Records a real walkthrough of the running app (1080x1920, no cursor, no audio).
 * Uses the Chrome DevTools screencast, then ffmpeg to assemble the mp4.
 *
 *   node scripts/record.mjs [baseUrl] [outFile]
 */
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const BASE = process.argv[2] ?? "http://127.0.0.1:3100";
const OUT = process.argv[3] ?? "video/touch-demo.mp4";
const FRAMES = "/tmp/touch-frames";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SPEED = 0.62; // keep the whole walkthrough inside one short run
const hold = (ms) => sleep(ms * SPEED);

fs.rmSync(FRAMES, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });
fs.mkdirSync("video", { recursive: true });

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGE ERROR:", e.message));

const client = await page.createCDPSession();
const frames = [];
let seq = 0;
const t0 = Date.now();
client.on("Page.screencastFrame", async (f) => {
  const file = `${FRAMES}/f${String(seq++).padStart(6, "0")}.jpg`;
  fs.writeFileSync(file, Buffer.from(f.data, "base64"));
  frames.push({ file, at: Date.now() - t0 });
  try { await client.send("Page.screencastFrameAck", { sessionId: f.sessionId }); } catch {}
});
await client.send("Page.startScreencast", { format: "jpeg", quality: 85, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 });

async function click(text, wait = 900) {
  wait = wait * SPEED;
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll("button, a, label")].find((e) => (e.textContent || "").replace(/\s+/g, " ").includes(t));
    if (el) { el.click(); return true; }
    return false;
  }, text);
  if (!ok) console.log("  (not found:", text, ")");
  await sleep(wait);
}
async function scroll(y = 600, ms = 900) {
  await page.evaluate((y) => window.scrollBy({ top: y, behavior: "smooth" }), y);
  await sleep(ms);
}

try {
  // ---------- 1) new customer signup ----------
  await page.goto(`${BASE}/welcome`, { waitUntil: "networkidle0" });
  await hold(2600);
  await click("يلا نبدأ", 1400);
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]'); if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
  await page.type('input[name="phone"]', "01098765432", { delay: 60 });
  await hold(700);
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 15000 });
  await hold(900);
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type("1111", { delay: 220 });
  await hold(900);
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await sleep(1600);
  await page.type('input[name="name"]', "هاجر مصطفي", { delay: 80 });
  await hold(600);
  await click("زهراء المعادي", 500);
  await hold(500);
  await click("كمّلي", 1800);
  await hold(1500);
  await click("اسمحي بالإشعارات", 1800);
  await hold(2200);

  // ---------- 2) home, chips, nearby ----------
  await scroll(320, 1200);
  await scroll(-320, 900);
  await click("سبا", 2000);
  await hold(1800);
  await click("مكياج", 1600);
  await hold(1400);

  // ---------- 3) search results, map, salon card ----------
  await page.goto(`${BASE}/search?cat=SPA`, { waitUntil: "networkidle0" });
  await hold(2400);
  await scroll(420, 1400);
  await scroll(-420, 800);
  await page.goto(`${BASE}/map?cat=SPA`, { waitUntil: "networkidle0" });
  await hold(2400);
  await page.goto(`${BASE}/salon/nile-spa`, { waitUntil: "networkidle0" });
  await hold(2200);
  await page.evaluate(() => { const el = [...document.querySelectorAll("div")].find((d) => (d.textContent || "").includes("اقلب البطاقة للعروض والأختام")); el?.click(); });
  await hold(1800);
  await scroll(430, 1600);
  await scroll(430, 1500);

  // ---------- 4) booking + WhatsApp message ----------
  await page.goto(`${BASE}/salon/nile-spa/book`, { waitUntil: "networkidle0" });
  await hold(2000);
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll("form button[type=button]")].filter((b) => b.querySelectorAll("span").length === 2);
    if (btns[1]) btns[1].click();
  });
  await hold(900);
  await page.evaluate(() => {
    const slot = [...document.querySelectorAll("form button[type=button]")].find((b) => /\d{1,2}:\d{2}/.test((b.textContent || "").trim()));
    if (slot) slot.click();
  });
  await hold(1200);
  await page.evaluate(() => [...document.querySelectorAll("button[type=submit]")].pop()?.click());
  await sleep(2200);
  await hold(2600);
  await scroll(420, 1600);

  // ---------- 5) my bookings ----------
  await page.goto(`${BASE}/bookings`, { waitUntil: "networkidle0" });
  await hold(2800);
  await scroll(400, 1500);

  // ---------- 6) salon side: request, accept, attend, payment ----------
  await page.deleteCookie(...(await page.cookies()));
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]'); if (i) i.value = ""; });
  await page.type('input[name="phone"]', "01000000002", { delay: 60 });
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 15000 });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type("1111", { delay: 200 });
  await hold(600);
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await sleep(1800);
  await hold(2400);
  await click("أكدي الحجز", 2000);
  await hold(2200);
  await scroll(300, 1300);
  await click("حضرت", 1800);
  await hold(2000);
  await scroll(200, 900);
  await page.goto(`${BASE}/owner/customers`, { waitUntil: "networkidle0" });
  await hold(2200);
  const firstCustomer = await page.evaluate(() => {
    const a = [...document.querySelectorAll("a")].find((x) => (x.getAttribute("href") || "").includes("/owner/customers/c"));
    return a?.getAttribute("href") ?? null;
  });
  if (firstCustomer) {
    await page.goto(`${BASE}${firstCustomer}/pay`, { waitUntil: "networkidle0" });
    await hold(2200);
    await click("كارت", 1200);
    await hold(900);
    await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => (b.textContent || "").includes("تم استلام"))?.click());
    await sleep(2200);
    await hold(2200);
  }

  // ---------- 7) owner edits the card ----------
  await page.goto(`${BASE}/owner/card`, { waitUntil: "networkidle0" });
  await hold(2000);
  await scroll(500, 1400);
  await click("إضافة خدمة", 1200);
  await page.evaluate(() => {
    const form = [...document.querySelectorAll("form")].find((f) => f.textContent.includes("إضافة الخدمة"));
    form.querySelector('input[name="name"]').value = "مساج للظهر ٣٠ دقيقة";
    form.querySelector('input[name="durationMin"]').value = "30";
    form.querySelector('input[name="price"]').value = "320";
  });
  await hold(1400);
  await click("إضافة الخدمة", 2000);
  await hold(2200);
  await scroll(300, 1200);

  // ---------- 8) admin ----------
  await page.deleteCookie(...(await page.cookies()));
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]'); if (i) i.value = ""; });
  await page.type('input[name="phone"]', "01000000001", { delay: 60 });
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 15000 });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type("1111", { delay: 200 });
  await hold(500);
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await sleep(1800);
  await hold(2800);
  await scroll(500, 1600);
  await scroll(500, 1600);
  await page.goto(`${BASE}/admin/salons`, { waitUntil: "networkidle0" });
  await hold(2400);
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll("div")].filter((d) => (d.textContent || "").includes("لوتس سبا"));
    const row = rows.reverse().find((d) => [...d.querySelectorAll("button")].some((b) => (b.textContent || "").includes("إيقاف مؤقت")));
    [...(row?.querySelectorAll("button") ?? [])].find((b) => (b.textContent || "").includes("إيقاف مؤقت"))?.click();
  });
  await sleep(2200);
  await hold(2600);
} finally {
  await sleep(500);
  await client.send("Page.stopScreencast").catch(() => {});
  await browser.close();
}

// ---- assemble ----
frames.sort((a, b) => a.at - b.at);
const lines = [];
for (let i = 0; i < frames.length; i++) {
  const next = frames[i + 1]?.at ?? frames[i].at + 200;
  const dur = Math.max(0.05, Math.min(2, (next - frames[i].at) / 1000));
  lines.push(`file '${frames[i].file}'`, `duration ${dur.toFixed(3)}`);
}
lines.push(`file '${frames[frames.length - 1].file}'`);
fs.writeFileSync("/tmp/touch-concat.txt", lines.join("\n"));

console.log("concat list ready: /tmp/touch-concat.txt");
if (process.env.ASSEMBLE === "1") execFileSync("ffmpeg", [
  "-y", "-f", "concat", "-safe", "0", "-i", "/tmp/touch-concat.txt",
  "-vf", "fps=30,scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=#FBF1ED",
  "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT,
], { stdio: "inherit" });

const total = frames.length ? (frames[frames.length - 1].at - frames[0].at) / 1000 : 0;
console.log(`frames=${frames.length} duration≈${total.toFixed(1)}s → ${OUT}`);
