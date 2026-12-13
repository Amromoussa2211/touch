/**
 * Video v2: the brand splash, the loyalty card earning and spending a reward,
 * and the individual-stylist journey end to end.
 * Real app, 1080x1920, 30fps, no audio, no cursor. Chrome DevTools screencast + ffmpeg.
 *
 *   node scripts/record2.mjs [baseUrl] [outFile]
 */
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const BASE = process.argv[2] ?? "http://127.0.0.1:3100";
const OUT = process.argv[3] ?? "video/touch-demo-v2.mp4";
const FRAMES = "/tmp/touch-frames2";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SPEED = 0.85; // hold long enough to read, still one short take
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
  try {
    await client.send("Page.screencastFrameAck", { sessionId: f.sessionId });
  } catch {}
});
await client.send("Page.startScreencast", { format: "jpeg", quality: 85, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 });

async function click(text, wait = 1000) {
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll("button, a, label")].find((e) => (e.textContent || "").replace(/\s+/g, " ").includes(t));
    if (el) {
      el.click();
      return true;
    }
    return false;
  }, text);
  if (!ok) console.log("  (not found:", text, ")");
  await sleep(wait * SPEED);
  return ok;
}

async function scroll(y = 500, ms = 1100) {
  await page.evaluate((y) => window.scrollBy({ top: y, behavior: "smooth" }), y);
  await sleep(ms * SPEED);
}

async function login(phone) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    const i = document.querySelector('input[name="phone"]');
    if (i) {
      i.value = "";
      i.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await page.type('input[name="phone"]', phone, { delay: 55 });
  await hold(600);
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 15000 });
  await hold(700);
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type("1111", { delay: 190 });
  await hold(700);
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await sleep(1900);
}

async function logout() {
  const cookies = await page.cookies();
  for (const c of cookies) await page.deleteCookie(c);
}

try {
  // ---------- 1) the splash, from the very first moment ----------
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await sleep(4200); // logo, title, arabic name, gold line, tagline, footer, then the fade
  await hold(900);
  await page.screenshot({ path: "shots/v2-01-first-screen.png" });

  // ---------- 2) loyalty: flip the card, earn the last stamp, spend the reward ----------
  await login("01000000003");
  await page.goto(`${BASE}/salon/layla-beauty`, { waitUntil: "networkidle0" });
  await hold(2200);
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('[style*="perspective"]')][0];
    el?.click();
  });
  await hold(2600); // the contact sheet + the 9/10 strip
  await scroll(280, 1400);
  await page.evaluate(() => {
    const el = [...document.querySelectorAll('[style*="perspective"]')][0];
    el?.click();
  });
  await hold(1200);
  await page.goto(`${BASE}/bookings`, { waitUntil: "networkidle0" });
  await hold(2000);
  await scroll(420, 1500);
  await scroll(-420, 900);

  // the salon side: record the visit, the card reaches 10/10, then the reward is spent
  await logout();
  await login("01000000002");
  await page.goto(`${BASE}/owner/customers`, { waitUntil: "networkidle0" });
  await hold(1800);
  await page.evaluate(() => {
    const a = [...document.querySelectorAll('a[href^="/owner/customers/"]')].find((x) => (x.textContent || "").includes("سلمى"));
    a?.click();
  });
  await hold(2400);
  await scroll(360, 1400);
  await page.goto(`${BASE}/owner/customers`, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    const a = [...document.querySelectorAll('a[href^="/owner/customers/"]')].find((x) => (x.textContent || "").includes("سلمى"));
    a?.click();
  });
  await sleep(1600);
  await click("تسجيل الدفع", 2000);
  await hold(2400); // "الختم 10 من 10"
  await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => (b.textContent || "").includes("تم استلام"))?.click());
  await sleep(2300);
  await hold(2000); // customer file: 10/10 + مكافأة جاهزة
  await page.goto(page.url().replace(/\?.*$/, "") + "", { waitUntil: "networkidle0" });
  await hold(1600);
  await click("تسجيل الدفع", 2000);
  await hold(2200); // the reward block
  await click("استخدمي المكافأة", 2400);
  await hold(2400); // "تم استخدام المكافأة"
  await scroll(320, 1300);

  // the customer sees the card back at zero
  await logout();
  await login("01000000003");
  await page.goto(`${BASE}/bookings`, { waitUntil: "networkidle0" });
  await hold(2200);
  await scroll(420, 1500);

  // ---------- 3) individual stylists ----------
  await logout();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    const i = document.querySelector('input[name="phone"]');
    if (i) {
      i.value = "";
      i.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await page.type('input[name="phone"]', "01099990001", { delay: 55 });
  await hold(500);
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 15000 });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type("1111", { delay: 190 });
  await hold(600);
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await sleep(1700);
  await page.type('input[name="name"]', "سلمى فؤاد", { delay: 75 });
  await hold(600);
  await click("كمّلي", 1900);

  await page.goto(`${BASE}/join/stylist`, { waitUntil: "networkidle0" });
  await hold(1600);
  await page.type('input[name="name"]', "سلمى فؤاد", { delay: 45 });
  await page.type('input[name="district"]', "المعادي", { delay: 45 });
  await page.type('input[name="whatsapp"]', "01099990001", { delay: 40 });
  await page.type('textarea[name="bio"]', "خبرة ٨ سنين في مكياج العرايس والمناسبات، بجيب الشنطة كاملة معايا وأشتغل في بيتك.", { delay: 18 });
  await hold(800);
  await click("مكياج", 600);
  await click("شعر", 600);
  const fileInput = await page.$('input[type="file"]');
  await fileInput.uploadFile("public/photos/team1.jpg");
  await sleep(2600);
  await hold(1200);
  await scroll(420, 1600);
  await page.type('input[placeholder="مثال: مكياج عروس"]', "مكياج عروس", { delay: 55 });
  await page.type('input[placeholder="350"]', "600", { delay: 60 });
  await page.type('input[placeholder="60"]', "90", { delay: 60 });
  await hold(1400);
  await scroll(380, 1500);
  await hold(1200);
  await click("إرسال الطلب للمراجعة", 2600);
  await hold(2800); // قيد المراجعة

  // admin approves her
  await logout();
  await login("01000000001");
  await page.goto(`${BASE}/admin/requests`, { waitUntil: "networkidle0" });
  await hold(2800);
  await scroll(300, 1300);
  await click("اعتماد الصفحة", 2400);
  await hold(2400);

  // the customer finds her and books at home
  await logout();
  await login("01000000003");
  await page.goto(`${BASE}/search?who=individual`, { waitUntil: "networkidle0" });
  await hold(2400);
  await page.evaluate(() => {
    const a = [...document.querySelectorAll("a")].find((x) => (x.textContent || "").includes("سلمى فؤاد"));
    a?.click();
  });
  await sleep(1900);
  await hold(2400); // profile: bio, specialties, gallery
  await scroll(420, 1500);
  await scroll(420, 1400);
  await click("احجزي موعد", 2200);
  await hold(2000);
  await page.evaluate(() => {
    const slot = [...document.querySelectorAll("form button[type=button]")].find((b) => /\d{1,2}:\d{2}/.test((b.textContent || "").replace(/[\u2066\u2069]/g, "")));
    if (slot) slot.click();
  });
  await hold(1200);
  await scroll(360, 1400);
  await hold(1200);
  await page.type('input[name="address"]', "٢٢ شارع ٩، المعادي، الدور التالت، شقة ٧", { delay: 40 });
  await page.type('input[name="addressNote"]', "جنب صيدلية العزبي", { delay: 40 });
  await hold(1400);
  await page.evaluate(() => [...document.querySelectorAll("button[type=submit]")].pop()?.click());
  await sleep(2400);
  await hold(2600); // booking page with the address
  await scroll(360, 1400);

  // the stylist sees it on her own dashboard
  await logout();
  await login("01099990001");
  await page.goto(`${BASE}/owner`, { waitUntil: "networkidle0" });
  await hold(3000);
  await scroll(240, 1300);
} finally {
  await sleep(400);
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
fs.writeFileSync("/tmp/touch-concat2.txt", lines.join("\n"));

if (process.env.ASSEMBLE === "1") {
  execFileSync("ffmpeg", [
    "-y", "-f", "concat", "-safe", "0", "-i", "/tmp/touch-concat2.txt",
    "-vf", "fps=30,scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=#200F17",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT,
  ], { stdio: "inherit" });
}

const total = frames.length ? (frames[frames.length - 1].at - frames[0].at) / 1000 : 0;
console.log(`frames=${frames.length} duration≈${total.toFixed(1)}s → ${OUT}`);
