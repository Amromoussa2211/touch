/**
 * Short clip for the multi-country feature: the map country switcher, moving between
 * Cairo, Riyadh and Dubai, and a salon from each market priced in its own currency.
 * 1080x1920, 30fps, no audio, no cursor.
 */
import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
import { createHmac } from "node:crypto";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const BASE = "http://127.0.0.1:3100";
const OUT = "video/touch-map-clip.mp4";
const FRAMES = "/tmp/touch-frames-map";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const hold = (ms: number) => sleep(ms);

const db = new PrismaClient();
const u = await db.user.findUnique({ where: { phone: "01000000003" } });
const payload = Buffer.from(JSON.stringify({ userId: u!.id, role: u!.role, name: u!.name, phone: u!.phone })).toString("base64url");
const sig = createHmac("sha256", process.env.SESSION_SECRET ?? "dev-only-secret").update(payload).digest("base64url");

fs.rmSync(FRAMES, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.evaluateOnNewDocument(() => {
  try {
    sessionStorage.setItem("touch_splash_seen", "1");
  } catch {}
});
await browser.setCookie({ name: "touch_session", value: `${payload}.${sig}`, domain: "127.0.0.1", path: "/", httpOnly: true });

const client = await page.createCDPSession();
const frames: { file: string; at: number }[] = [];
let seq = 0;
const t0 = Date.now();
client.on("Page.screencastFrame", async (f: any) => {
  const file = `${FRAMES}/f${String(seq++).padStart(6, "0")}.jpg`;
  fs.writeFileSync(file, Buffer.from(f.data, "base64"));
  frames.push({ file, at: Date.now() - t0 });
  try {
    await client.send("Page.screencastFrameAck", { sessionId: f.sessionId });
  } catch {}
});
await client.send("Page.startScreencast", { format: "jpeg", quality: 85, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 });

const tap = async (text: string, wait = 1200) => {
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll("a, button")].find((e) => (e.textContent || "").trim() === t || (e.textContent || "").includes(t));
    if (el) {
      el.click();
      return true;
    }
    return false;
  }, text);
  if (!ok) console.log("  (not found:", text, ")");
  await sleep(wait);
};

const parts: { name: string; from: number; to: number }[] = [];
let partStart = 0;
const mark = (name: string) => {
  const at = Date.now() - t0;
  parts.push({ name, from: partStart, to: at });
  partStart = at;
  console.log(`OK ${name} t=${(at / 1000).toFixed(1)}s`);
};

// 1) Cairo map
await page.goto(`${BASE}/map`, { waitUntil: "networkidle2" });
await sleep(4200); // tiles
await hold(1200);
mark("خريطة القاهرة");

// 2) move around Cairo, then switch to Saudi Arabia
await page.mouse.move(270, 480);
await page.mouse.down();
await page.mouse.move(180, 380, { steps: 18 });
await page.mouse.up();
await sleep(1400);
await tap("السعودية", 4600);
mark("السويتشر → السعودية (الرياض وجدة)");

// 3) UAE, then open a Dubai salon
await tap("الإمارات", 4200);
mark("السويتشر → الإمارات (دبي وأبوظبي)");
await page.evaluate(() => {
  const pin = document.querySelector(".leaflet-marker-icon") as HTMLElement | null;
  pin?.click();
});
await sleep(1600);
mark("بين على الخريطة");
await tap("افتحي البطاقة", 2600);
await hold(1400);
await page.evaluate(() => window.scrollBy({ top: 420, behavior: "smooth" }));
await sleep(1500);
mark("بطاقة صالون دبي بالدرهم");

// 4) search results in each market, priced in its own currency
await page.goto(`${BASE}/search?country=SA`, { waitUntil: "networkidle0" });
await hold(2200);
await page.evaluate(() => window.scrollBy({ top: 260, behavior: "smooth" }));
await sleep(1200);
mark("نتايج البحث السعودية بالريال");

await page.goto(`${BASE}/search?country=AE`, { waitUntil: "networkidle0" });
await hold(2000);
await page.evaluate(() => window.scrollBy({ top: 260, behavior: "smooth" }));
await sleep(1200);
mark("نتايج البحث الإمارات بالدرهم");

await sleep(400);
await client.send("Page.stopScreencast").catch(() => {});
await browser.close();
await db.$disconnect();

frames.sort((a, b) => a.at - b.at);
const lines: string[] = [];
for (let i = 0; i < frames.length; i++) {
  const next = frames[i + 1]?.at ?? frames[i].at + 150;
  lines.push(`file '${frames[i].file}'`, `duration ${Math.max(0.05, (next - frames[i].at) / 1000).toFixed(3)}`);
}
lines.push(`file '${frames[frames.length - 1].file}'`);
fs.writeFileSync("/tmp/concat-map.txt", lines.join("\n"));
fs.writeFileSync("/tmp/map-parts.json", JSON.stringify(parts, null, 2));

execFileSync("ffmpeg", [
  "-y", "-f", "concat", "-safe", "0", "-i", "/tmp/concat-map.txt",
  "-vf", "fps=30,scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=#200F17",
  "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT,
], { stdio: "inherit" });

const total = (frames[frames.length - 1].at - frames[0].at) / 1000;
console.log(`frames=${frames.length} duration≈${total.toFixed(1)}s → ${OUT}`);
