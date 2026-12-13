/**
 * One silent clip: the map with the Cyprus country filter pressed, Cyprus salon pins visible.
 * 1080x1920, 30fps, no audio. Assertions: pins must exist before the click and after it.
 *
 *   npx tsx scripts/record-cyprus.mts
 */
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const FRAMES = "/tmp/cy-frames";
const OUT = process.env.OUT ?? "/downloads/touch-cyprus-map-silent.mp4";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

fs.rmSync(FRAMES, { recursive: true, force: true });
fs.mkdirSync(FRAMES, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("PAGE ERROR:", e.message));

// ---- login as the demo customer (needed: the map page redirects guests) ----
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await page.evaluate(() => {
  const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
  if (i) {
    i.value = "";
    i.dispatchEvent(new Event("input", { bubbles: true }));
  }
});
await page.type('input[name="phone"]', "01000000003", { delay: 55 });
await sleep(400);
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 20000 });
await sleep(500);
  const demoCode = await page.evaluate(() => {
    const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
    return m ? m[1] : "";
  });
await page.focus('input[maxlength="1"]');
await page.keyboard.type(demoCode, { delay: 180 });
await sleep(400);
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(2200);

// ---- the map, with every tile painted and every pin on screen ----
const settle = async (label: string, pinsWanted: (n: number) => boolean) => {
  // every tile must carry Leaflet's "loaded" class (complete alone is not enough: a tile can be
  // decoded while its container is still invisible), and the picture must hold still for 700ms
  const ready = () =>
    page.evaluate((fnBody) => {
      const tiles = [...document.querySelectorAll("img.leaflet-tile")] as HTMLImageElement[];
      const painted = tiles.length > 0 && tiles.every((t) => t.complete && t.naturalWidth > 0 && t.classList.contains("leaflet-tile-loaded"));
      const pins = document.querySelectorAll(".touch-pin").length;
      return painted && new Function("n", `return (${fnBody})(n)`)(pins) ? tiles.length : -1;
    }, pinsWanted.toString());

  const started = Date.now();
  let stable = 0;
  let last = -2;
  while (Date.now() - started < 40000) {
    const n = await ready();
    stable = n > 0 && n === last ? stable + 1 : 0;
    last = n;
    if (stable >= 2) break;
    await sleep(350);
  }
  if (stable < 2) throw new Error(`${label}: map never finished loading`);
  const info = await page.evaluate(() => ({
    tiles: document.querySelectorAll("img.leaflet-tile").length,
    pins: document.querySelectorAll(".touch-pin").length,
  }));
  console.log(`${label}: tiles=${info.tiles} pins=${info.pins}`);
  return info;
};

await page.goto(`${BASE}/map?country=CY`, { waitUntil: "networkidle0" });
await settle("CY warmup", (n) => n === 4);
await sleep(2500);

await page.goto(`${BASE}/map`, { waitUntil: "networkidle0" });
const eg = await settle("EG map", (n) => n > 1);
await sleep(1200);

// force a continuous repaint so the screencast emits frames during the holds
await page.evaluate(() => {
  const d = document.createElement("div");
  d.id = "__pulse";
  d.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;background:#200F17;z-index:99999;pointer-events:none";
  document.body.appendChild(d);
  const kf = document.createElement("style");
  kf.textContent = "@keyframes __pulseK{0%{opacity:.02}50%{opacity:.05}100%{opacity:.02}}#__pulse{animation:__pulseK 120ms linear infinite}";
  document.head.appendChild(kf);
});

// ---- record ----
const client = await page.createCDPSession();
const frames: { file: string; at: number }[] = [];
let seq = 0;
const t0 = Date.now();
const marks: { name: string; at: number }[] = [];
const mark = (name: string) => {
  const at = Date.now() - t0;
  marks.push({ name, at });
  console.log(`MARK ${name} t=${(at / 1000).toFixed(2)}s`);
};
client.on("Page.screencastFrame", async (f: any) => {
  const file = `${FRAMES}/f${String(seq++).padStart(6, "0")}.jpg`;
  fs.writeFileSync(file, Buffer.from(f.data, "base64"));
  frames.push({ file, at: Date.now() - t0 });
  try {
    await client.send("Page.screencastFrameAck", { sessionId: f.sessionId });
  } catch {}
});
await client.send("Page.startScreencast", { format: "jpeg", quality: 85, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 });
await sleep(400);
mark("rec-start");

// 1. the map as it opens (Egypt)
await sleep(2500);

// 2. press the Cyprus country chip
mark("click-cyprus");
const chip = await page.evaluateHandle(() => [...document.querySelectorAll("a")].find((e) => (e.textContent || "").trim() === "قبرص") ?? null);
const chipEl = chip.asElement();
if (!chipEl) throw new Error("chip قبرص not found");
await chipEl.click();
await page.waitForFunction(() => location.search.includes("country=CY"), { timeout: 15000, polling: 50 });
mark("clicked-cyprus");

// 3. wait until the Cyprus map is fully painted with all four pins
const cy = await settle("CY map", (n) => n === 4);
mark("cyprus-pins-visible");

// 4. hold on the pinned map
await sleep(6500);
mark("rec-end");

await client.send("Page.stopScreencast");
await browser.close();

// ---- assemble: sample the captured frames at a fixed 30fps, 1080x1920, silent ----
const SEQ = "/tmp/cy-seq";
fs.rmSync(SEQ, { recursive: true, force: true });
fs.mkdirSync(SEQ, { recursive: true });
const lastAt = frames[frames.length - 1].at;
const total = Math.round((lastAt / 1000) * 30);
let pick = 0;
for (let i = 0; i < total; i++) {
  const t = (i * 1000) / 30;
  while (pick + 1 < frames.length && frames[pick + 1].at <= t) pick++;
  fs.copyFileSync(frames[pick].file, `${SEQ}/f${String(i).padStart(6, "0")}.jpg`);
}
execFileSync(
  "ffmpeg",
  [
    "-y",
    "-framerate",
    "30",
    "-i",
    `${SEQ}/f%06d.jpg`,
    "-vf",
    "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=#200F17",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "20",
    "-an",
    "-movflags",
    "+faststart",
    OUT,
  ],
  { stdio: "inherit" },
);

const vlen = Number(
  execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", OUT]).toString().trim(),
);
const audio = execFileSync("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", OUT])
  .toString()
  .trim();
const k = 1;
console.log(`\nOUT ${OUT}  ${vlen.toFixed(2)}s  frames=${frames.length}  audioStreams=${audio === "" ? 0 : audio}`);
console.log(`CYPRUS markers (${cy.pins} pins) visible at t=${((marks.find((m) => m.name === "cyprus-pins-visible")!.at / 1000) * k).toFixed(2)}s of the final file`);
console.log("marks:", marks.map((m) => `${m.name}=${((m.at / 1000) * k).toFixed(2)}s`).join("  "));
fs.writeFileSync("/tmp/cy-marks.json", JSON.stringify({ vlen, k, marks, cy }, null, 2));
