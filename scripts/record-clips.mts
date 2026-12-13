/**
 * The seven silent feature clips (1080x1920, 30fps, no audio), each starting from a
 * readable screen. Every clip prints the second its key event happens.
 *
 *   npx tsx scripts/record-clips.mts
 */
import puppeteer, { type Page } from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const BASE = "http://127.0.0.1:3100";
const OUT = "/downloads";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const db = new PrismaClient();

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();

async function login(phone: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await sleep(1200);
  await page.evaluate(() => {
    const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
    if (i) {
      i.value = "";
      i.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await page.type('input[name="phone"]', phone, { delay: 25 });
  await sleep(300);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2500);
  const code = await page.evaluate(() => {
    const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
    return m ? m[1] : "";
  });
  if (!code) throw new Error(`no demo code for ${phone} (${page.url()})`);
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code, { delay: 80 });
  await sleep(300);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2200);
}

async function logout() {
  for (const c of await page.cookies()) await page.deleteCookie(c);
}

/** records one clip and encodes it at a fixed 30fps */
async function clip(name: string, body: () => Promise<void>) {
  const dir = `/tmp/clip-${name}`;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const client = await page.createCDPSession();
  const frames: { file: string; at: number }[] = [];
  let seq = 0;
  const t0 = Date.now();
  const marks: string[] = [];
  const mark = (label: string) => marks.push(`${label}=${((Date.now() - t0) / 1000).toFixed(2)}s`);
  client.on("Page.screencastFrame", async (f: any) => {
    const file = `${dir}/f${String(seq++).padStart(6, "0")}.jpg`;
    fs.writeFileSync(file, Buffer.from(f.data, "base64"));
    frames.push({ file, at: Date.now() - t0 });
    try {
      await client.send("Page.screencastFrameAck", { sessionId: f.sessionId });
    } catch {}
  });
  await page.evaluate(() => {
    if (document.getElementById("__pulse")) return;
    const d = document.createElement("div");
    d.id = "__pulse";
    d.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;background:#200F17;z-index:99999;pointer-events:none";
    document.body.appendChild(d);
    const kf = document.createElement("style");
    kf.textContent = "@keyframes __pulseK{0%{opacity:.02}50%{opacity:.06}100%{opacity:.02}}#__pulse{animation:__pulseK 120ms linear infinite}";
    document.head.appendChild(kf);
  });
  await client.send("Page.startScreencast", { format: "jpeg", quality: 85, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 });
  await sleep(300);
  mark("start");
  await body();
  mark("end");
  await client.send("Page.stopScreencast");

  const wall = Date.now() - t0;
  const total = Math.round((wall / 1000) * 30);
  let pick = 0;
  const seqDir = `${dir}-seq`;
  fs.rmSync(seqDir, { recursive: true, force: true });
  fs.mkdirSync(seqDir, { recursive: true });
  for (let i = 0; i < total; i++) {
    const t = (i * 1000) / 30;
    while (pick + 1 < frames.length && frames[pick + 1].at <= t) pick++;
    fs.copyFileSync(frames[pick].file, `${seqDir}/f${String(i).padStart(6, "0")}.jpg`);
  }
  const out = `${OUT}/${name}.mp4`;
  execFileSync("ffmpeg", ["-y", "-v", "error", "-framerate", "30", "-i", `${seqDir}/f%06d.jpg`, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-an", "-movflags", "+faststart", out]);
  const dur = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out]).toString().trim());
  console.log(`CLIP ${name}: ${dur.toFixed(1)}s | ${marks.join(" ")}`);
}

const clickText = async (text: string) =>
  page.evaluate((t) => {
    const el = [...document.querySelectorAll("button, a")].find((e) => (e.textContent || "").replace(/\s+/g, " ").includes(t));
    if (!el) return false;
    (el as HTMLElement).click();
    return true;
  }, text);

const pickStylist = (name: string) =>
  page.evaluate((n) => {
    const h = [...document.querySelectorAll("h3")].find((e) => (e.textContent || "").trim() === "اختاري الكوافيرة");
    if (!h) return false;
    const btns = [...h.parentElement!.nextElementSibling!.querySelectorAll("button")] as HTMLElement[];
    const t = btns.find((b) => (b.textContent || "").includes(n));
    if (!t) return false;
    t.click();
    return true;
  }, name);

const pickSlot = () =>
  page.evaluate(() => {
    const h = [...document.querySelectorAll("h3")].find((e) => (e.textContent || "").trim() === "اختاري الميعاد");
    if (!h) return null;
    const btn = h.parentElement!.nextElementSibling!.querySelector("button") as HTMLElement | null;
    if (!btn) return null;
    btn.click();
    return (btn.textContent || "").trim();
  });

const scrollTo = (text: string) =>
  page.evaluate((t) => {
    const el = [...document.querySelectorAll("h2, h3, div")].find((e) => (e.textContent || "").trim() === t);
    el?.scrollIntoView({ block: "center" });
    return !!el;
  }, text);

// ---------- 1. team + stylist picker ----------
await login("01000000003");
await page.goto(`${BASE}/salon/layla-beauty`, { waitUntil: "networkidle0" });
await sleep(800);
await scrollTo("الفريق");
await sleep(500);
await clip("clip1-team-and-stylist", async () => {
  await sleep(3000);
  await clickText("احجزي موعد");
  await sleep(2200);
  const ok = await pickStylist("سارة فتحي");
  console.log("  picked stylist:", ok);
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll("div")].filter((d) => (d.textContent || "").trim().startsWith("الكوافيرة") && d.children.length === 2);
    rows[rows.length - 1]?.scrollIntoView({ block: "center" });
  });
  await sleep(2600);
});

// ---------- 2. the same slot, taken a moment earlier ----------
await page.goto(`${BASE}/salon/layla-beauty/book`, { waitUntil: "networkidle0" });
await sleep(700);
await pickStylist("سارة فتحي");
await sleep(300);
const slotLabel = await pickSlot();
await sleep(300);
const staffId = await page.evaluate(() => (document.querySelector('input[name="staffId"]') as HTMLInputElement | null)?.value ?? "");
const startsAt = await page.evaluate(() => (document.querySelector('input[name="startsAt"]') as HTMLInputElement | null)?.value ?? "");
const salon = await db.salon.findUnique({ where: { slug: "layla-beauty" } });
const svc = await db.service.findFirst({ where: { salonId: salon!.id }, orderBy: { sortOrder: "asc" } });
const otherCustomer = await db.user.findUnique({ where: { phone: "01012345671" } });
await clip("clip2-double-booking-refused", async () => {
  await sleep(3200);
  // another customer claims exactly this stylist + instant, one moment before the tap
  await db.booking.create({
    data: {
      salonId: salon!.id,
      customerId: otherCustomer!.id,
      serviceId: svc!.id,
      staffId,
      startsAt: new Date(startsAt),
      durationMin: svc!.durationMin,
      price: svc!.price,
      status: "PENDING",
      whatsappText: "حجز من عميلة تانية في نفس اللحظة",
    },
  });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(4200);
});
console.log("  slot:", slotLabel, "| banner:", (await page.evaluate(() => document.body.innerText)).includes("الميعاد ده اتحجز قبلك"));

// ---------- 3. Riyadh salon on a Cairo phone ----------
await page.goto(`${BASE}/salon/lamsa-riyadh/book`, { waitUntil: "networkidle0" });
await sleep(900);
await scrollTo("اختاري الميعاد");
await sleep(400);
await clip("clip3-riyadh-timezone", async () => {
  await sleep(3200);
  await pickSlot();
  await sleep(600);
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll("div")].filter((d) => (d.textContent || "").trim().startsWith("الميعاد") && d.children.length === 2);
    rows[rows.length - 1]?.scrollIntoView({ block: "center" });
  });
  await sleep(3000);
});

// ---------- 4. the random login code ----------
await logout();
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await sleep(1500);
await clip("clip4-random-login-code", async () => {
  await page.evaluate(() => {
    const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
    if (i) {
      i.value = "";
      i.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await page.type('input[name="phone"]', "01000000003", { delay: 60 });
  await sleep(700);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(3200);
  const code = await page.evaluate(() => {
    const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
    return m ? m[1] : "";
  });
  await sleep(1500);
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code, { delay: 140 });
  await sleep(600);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2400);
});

// ---------- 5. the home address, for the assigned stylist only ----------
await logout();
await login("01000000002");
const home = await db.booking.findFirst({ where: { address: { not: null } }, include: { salon: { include: { owner: true } } } });
await page.goto(`${BASE}/owner`, { waitUntil: "networkidle0" });
await sleep(900);
await clip("clip5-address-denied", async () => {
  await sleep(3400);
  await page.goto(`${BASE}/booking/${home!.id}`, { waitUntil: "networkidle0" });
  await sleep(3200);
});
console.log("  other stylist landed on:", page.url().replace(BASE, ""));

// ---------- 6. reminders ----------
await page.goto(`${BASE}/reminders`, { waitUntil: "networkidle0" });
await sleep(1200);
await clip("clip6-reminders", async () => {
  await sleep(3600);
  await page.evaluate(() => window.scrollBy({ top: 420, behavior: "smooth" }));
  await sleep(3400);
});

// ---------- 7. commission + subscription ledger ----------
await logout();
await login("01000000001");
await page.goto(`${BASE}/admin`, { waitUntil: "networkidle0" });
await sleep(1200);
await clip("clip7-commission-and-subscription", async () => {
  await sleep(3200);
  await page.evaluate(() => window.scrollBy({ top: 520, behavior: "smooth" }));
  await sleep(2200);
  await page.goto(`${BASE}/admin/commissions`, { waitUntil: "networkidle0" });
  await sleep(2600);
});

await browser.close();
await db.$disconnect();
