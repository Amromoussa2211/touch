/**
 * The full raw walkthrough for the voice-over: splash -> signup -> home -> search -> card ->
 * booking -> WhatsApp message -> my bookings -> salon side (confirm, pay, 10/10, spend the reward,
 * card back to 0/10, customer file) -> stylist adds a service -> individual stylists end to end ->
 * platform dashboard.
 * 1080x1920, 30fps, no audio, no cursor. Every step asserts; the run stops at the first failure.
 *
 *   ASSEMBLE=1 npx tsx scripts/record3.mts
 */
import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const OUT = process.env.OUT ?? "video/touch-demo-v3.mp4";
const FRAMES = "/tmp/touch-frames3";
const SPEED = Number(process.env.SPEED ?? 1.05);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const hold = (ms: number) => sleep(ms * SPEED);

const db = new PrismaClient();
const salma = await db.user.findUnique({ where: { phone: "01000000003" } });
const layla = await db.salon.findUnique({ where: { slug: "layla-beauty" } });
if (!salma || !layla) throw new Error("seed missing");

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
// a 2px pulse keeps frames flowing while a screen holds still, so the cut never
// compresses the timeline when nothing is repainting
await page.evaluateOnNewDocument(() => {
  const attach = () => {
    if (!document.body || document.getElementById("__pulse")) return;
    const d = document.createElement("div");
    d.id = "__pulse";
    d.style.cssText = "position:fixed;left:0;top:0;width:2px;height:2px;background:#200F17;z-index:99999;pointer-events:none";
    document.body.appendChild(d);
    const kf = document.createElement("style");
    kf.textContent = "@keyframes __pulseK{0%{opacity:.02}50%{opacity:.06}100%{opacity:.02}}#__pulse{animation:__pulseK 120ms linear infinite}";
    document.head.appendChild(kf);
  };
  document.addEventListener("DOMContentLoaded", attach);
  setInterval(attach, 500);
});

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

const body = () => page.evaluate(() => document.body.innerText);
const steps: string[] = [];
const parts: { n: number; name: string; from: number; to: number }[] = [];
let partStart = 0;
function done(name: string) {
  const at = Date.now() - t0;
  steps.push(name);
  parts.push({ n: steps.length, name, from: partStart, to: at });
  partStart = at;
  fs.writeFileSync("/tmp/touch-parts.json", JSON.stringify(parts, null, 2));
  console.log(`OK  ${steps.length}. ${name}  (t=${(at / 1000).toFixed(1)}s)`);
}

async function must(name: string, fn: () => Promise<void>) {
  try {
    await fn();
  } catch (e: any) {
    console.log(`FAILED at "${name}": ${e.message}`);
    console.log("STEPS DONE:", steps.join(" | "));
    throw e;
  }
}

async function click(text: string, wait = 1000) {
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll("button, a, label")].find((e) => (e.textContent || "").replace(/\s+/g, " ").includes(t));
    if (el) {
      el.click();
      return true;
    }
    return false;
  }, text);
  if (!ok) throw new Error(`button not found: ${text}`);
  await sleep(wait * SPEED);
}

async function scroll(y = 500, ms = 1100) {
  await page.evaluate((y) => window.scrollBy({ top: y, behavior: "smooth" }), y);
  await sleep(ms * SPEED);
}

async function logout() {
  for (const c of await page.cookies()) await page.deleteCookie(c);
}

async function login(phone: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
    if (i) {
      i.value = "";
      i.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await page.type('input[name="phone"]', phone, { delay: 8 });
  await hold(180);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 15000 });
  await hold(600);
    const demoCode = await page.evaluate(() => {
    const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
    return m ? m[1] : "";
  });
await page.focus('input[maxlength="1"]');
  await page.keyboard.type(demoCode, { delay: 190 });
  await hold(600);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(700);
}

try {
  // 1 ---------- splash ----------
  await must("splash", async () => {
    await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
    await sleep(4300); // the whole animation, then the fade
    await hold(800);
  });
  done("السبلاش كاملة");

  // 2 ---------- new customer signs up with the code ----------
  await must("signup", async () => {
    await page.goto(`${BASE}/welcome`, { waitUntil: "networkidle0" });
    await hold(1800);
    await click("يلا نبدأ", 1400);
    await page.evaluate(() => {
      const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
      if (i) {
        i.value = "";
        i.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });
    await page.type('input[name="phone"]', "01098765432", { delay: 10 });
    await hold(250);
    await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
    await page.waitForSelector('input[maxlength="1"]', { timeout: 15000 });
    await hold(900);
      const demoCode = await page.evaluate(() => {
    const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
    return m ? m[1] : "";
  });
await page.focus('input[maxlength="1"]');
    await page.keyboard.type(demoCode, { delay: 220 });
    await hold(800);
    await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
    await sleep(1600);
    await page.type('input[name="name"]', "هاجر مصطفي", { delay: 80 });
    await hold(600);
    await click("زهراء المعادي", 500);
    await hold(500);
    // optional profile photo, from the gallery
    const avatarInput = await page.$('input[type="file"]');
    await avatarInput!.uploadFile("public/photos/salma.jpg");
    await sleep(2600);
    await hold(1400);
    await click("كمّلي", 1800);
    await hold(1400);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").includes("اسمحي"));
      b?.click();
    });
    await sleep(1600);
  });
  done("تسجيل عميلة جديدة بالكود");

  // 3 ---------- home, nearby, filters ----------
  await must("home", async () => {
    await page.goto(`${BASE}/`, { waitUntil: "networkidle0" });
    await hold(2400);
    await scroll(340, 1300);
    await scroll(-340, 900);
    await click("سبا", 2000);
    await hold(1400);
    await click("مكياج", 1600);
  });
  done("الرئيسية + الأماكن القريبة + الفلترة");

  // 4 ---------- search, salon card, the new card back ----------
  await must("search + card", async () => {
    await page.goto(`${BASE}/search?cat=SPA`, { waitUntil: "networkidle0" });
    await hold(2400);
    await scroll(420, 1400);
    await scroll(-420, 800);
    await page.goto(`${BASE}/salon/layla-beauty`, { waitUntil: "networkidle0" });
    await hold(2200);
    await page.evaluate(() => (document.querySelector('[style*="perspective"]') as HTMLElement)?.click());
    await hold(2600); // contact sheet
    await scroll(240, 1200);
    await page.evaluate(() => (document.querySelector('[style*="perspective"]') as HTMLElement)?.click());
    await hold(1400);
  });
  done("البحث + بطاقة الصالون + قلب البطاقة");

  // 5 ---------- services, slot, booking, WhatsApp message ----------
  await must("booking", async () => {
    await page.goto(`${BASE}/salon/layla-beauty/book`, { waitUntil: "networkidle0" });
    await hold(2000);
    await page.evaluate(() => {
      const btns = [...document.querySelectorAll("form button[type=button]")].filter((b) => b.querySelectorAll("span").length === 2);
      (btns[1] as HTMLElement | undefined)?.click();
    });
    await hold(1000);
    // take the last slot of today: the seeded day is busy, and this keeps the request on today's board
    await page.evaluate(() => {
      const slots = [...document.querySelectorAll("form button[type=button]")].filter((b) => /\d{1,2}:\d{2}/.test((b.textContent || "").trim()));
      (slots[slots.length - 1] as HTMLElement | undefined)?.click();
    });
    await hold(1200);
    await page.evaluate(() => ([...document.querySelectorAll("button[type=submit]")].pop() as HTMLElement)?.click());
    await sleep(2400);
    if (!page.url().includes("/booking/")) throw new Error(`booking not created: ${page.url()}`);
    await hold(2600);
    await scroll(380, 1400);
  });
  done("الخدمات + الميعاد + تأكيد الحجز + رسالة الواتساب");

  // 6 ---------- my bookings + the stamp card (the demo customer has 9/10) ----------
  await must("my bookings", async () => {
    await logout();
    await login("01000000003");
    await page.goto(`${BASE}/bookings`, { waitUntil: "networkidle0" });
    await hold(2200);
    await scroll(420, 1500);
    if (!(await body()).includes("أختام")) throw new Error("stamp card not on the bookings screen");
  });
  done("حجوزاتي + كارت الأختام");

  // 7 ---------- salon side: confirm, pay, 10/10, spend the reward, 0/10, customer file ----------
  await must("salon side + reward", async () => {
    await logout();
    await login("01000000002");
    await page.goto(`${BASE}/owner`, { waitUntil: "networkidle0" });
    await hold(2400);
    let confirmed = await page.evaluate(() => {
      const b = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").includes("أكدي الحجز"));
      if (b) {
        b.click();
        return true;
      }
      return false;
    });
    if (!confirmed) {
      await page.goto(`${BASE}/owner?tab=upcoming`, { waitUntil: "networkidle0" });
      await hold(1600);
      confirmed = await page.evaluate(() => {
        const b = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").includes("أكدي الحجز"));
        if (b) {
          b.click();
          return true;
        }
        return false;
      });
    }
    if (!confirmed) throw new Error("no pending request to confirm");
    await hold(2000);

    // salma's file: pay tomorrow's visit, the card reaches 10/10
    await page.goto(`${BASE}/owner/customers/${salma.id}`, { waitUntil: "networkidle0" });
    await hold(2200);
    await click("تسجيل الدفع", 2200);
    await hold(2200);
    if (!(await body()).includes("10")) throw new Error("stamp counter not at the limit");
    await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => (b.textContent || "").includes("تم استلام"))?.click());
    await sleep(2400);
    await hold(2200);
    if (!(await body()).includes("مكافأة جاهزة")) throw new Error("reward-ready state missing after payment");

    // the next visit spends the reward
    await page.goto(`${BASE}/owner/customers/${salma.id}`, { waitUntil: "networkidle0" });
    await hold(1600);
    await click("تسجيل الدفع", 2000);
    await hold(2000);
    await click("استخدمي المكافأة", 2600);
    if (!(await body()).includes("تم استخدام المكافأة")) throw new Error("reward not spent");
    await hold(2400);
    await scroll(320, 1300);

    // the customer's card is back at zero
    await logout();
    await login("01000000003");
    await page.goto(`${BASE}/bookings`, { waitUntil: "networkidle0" });
    await hold(2200);
    await scroll(420, 1500);
  });
  done("ناحية الصالون: قبول + دفع + 10/10 + استبدال المكافأة + 0/10 + ملف العميلة");

  // 8 ---------- the stylist adds a service and the price updates ----------
  await must("add service", async () => {
    await logout();
    await login("01000000002");
    await page.goto(`${BASE}/owner/card`, { waitUntil: "networkidle0" });
    await hold(2000);
    await scroll(460, 1400);
    await click("إضافة خدمة", 1300);
    await page.evaluate(() => {
      const form = [...document.querySelectorAll("form")].find((f) => (f.textContent || "").includes("إضافة الخدمة")) as HTMLFormElement | undefined;
      if (!form) throw new Error("service form missing");
      (form.querySelector('input[name="name"]') as HTMLInputElement).value = "مساج للظهر ٣٠ دقيقة";
      (form.querySelector('input[name="durationMin"]') as HTMLInputElement).value = "30";
      (form.querySelector('input[name="price"]') as HTMLInputElement).value = "320";
    });
    await hold(1200);
    await click("إضافة الخدمة", 2200);
    await hold(2000);
    await scroll(300, 1200);
    if (!(await body()).includes("مساج للظهر")) throw new Error("new service not listed");
  });
  done("الكوافير بتضيف خدمة والسعر بيتحدث");

  // 9 ---------- individual stylists end to end ----------
  await must("individual stylists", async () => {
    await logout();
    await login("01099990001");
    if (page.url().includes("/login/name")) {
      await page.type('input[name="name"]', "سلمى فؤاد", { delay: 70 });
      await hold(500);
      await click("كمّلي", 1900);
    }
    await page.goto(`${BASE}/join/stylist`, { waitUntil: "networkidle0" });
    if (!page.url().includes("/join/stylist")) throw new Error("applicant has no session");
    await hold(1500);
    await page.type('input[name="name"]', "سلمى فؤاد", { delay: 45 });
    await page.type('input[name="district"]', "المعادي", { delay: 45 });
    await page.type('input[name="whatsapp"]', "01099990001", { delay: 40 });
    await page.type('textarea[name="bio"]', "خبرة ٨ سنين في مكياج العرايس والمناسبات، بجيب الشنطة كاملة معايا وأشتغل في بيتك.", { delay: 16 });
    await hold(700);
    await click("مكياج", 600);
    await click("شعر", 600);
    const fileInput = await page.$('input[type="file"]');
    await fileInput!.uploadFile("public/photos/team1.jpg");
    await sleep(2600);
    await hold(1000);
    await scroll(420, 1500);
    await page.type('input[placeholder="مثال: مكياج عروس"]', "مكياج عروس", { delay: 50 });
    await page.type('input[placeholder="350"]', "600", { delay: 55 });
    await page.type('input[placeholder="60"]', "90", { delay: 55 });
    await hold(1300);
    await scroll(360, 1400);
    await hold(1000);
    await click("إرسال الطلب للمراجعة", 2800);
    if (!(await body()).includes("قيد المراجعة")) throw new Error("pending state missing");
    await hold(2400);

    await logout();
    await login("01000000001");
    await page.goto(`${BASE}/admin/requests`, { waitUntil: "networkidle0" });
    await hold(2600);
    await scroll(280, 1200);
    await click("اعتماد الصفحة", 2400);
    if (!(await body()).includes("بقت ظاهرة في البحث")) throw new Error("approval did not go through");
    await hold(2200);

    await logout();
    await login("01098765432");
    await page.goto(`${BASE}/search?who=individual`, { waitUntil: "networkidle0" });
    await hold(2200);
    if (!(await body()).includes("سلمى فؤاد")) throw new Error("approved stylist missing from search");
    await page.evaluate(() => {
      const a = [...document.querySelectorAll("a")].find((x) => (x.textContent || "").includes("سلمى فؤاد"));
      (a as HTMLElement | undefined)?.click();
    });
    await sleep(1900);
    await hold(2400);
    await scroll(420, 1400);
    await scroll(420, 1300);
    const href = page.url();
    await click("احجزي موعد", 2200);
    await hold(1900);
    await page.evaluate(() => {
      const slot = [...document.querySelectorAll("form button[type=button]")].find((b) => /\d{1,2}:\d{2}/.test((b.textContent || "").replace(/[\u2066\u2069]/g, "")));
      (slot as HTMLElement | undefined)?.click();
    });
    await hold(1100);
    await scroll(340, 1300);
    await page.type('input[name="address"]', "٢٢ شارع ٩، المعادي، الدور التالت، شقة ٧", { delay: 38 });
    await page.type('input[name="addressNote"]', "جنب صيدلية العزبي", { delay: 38 });
    await hold(1200);
    await page.evaluate(() => ([...document.querySelectorAll("button[type=submit]")].pop() as HTMLElement)?.click());
    await sleep(2400);
    if (!(await body()).includes("٢٢ شارع ٩")) throw new Error(`address not on the booking (${href})`);
    await hold(2400);
    await scroll(340, 1300);

    await logout();
    await login("01099990001");
    await page.goto(`${BASE}/owner`, { waitUntil: "networkidle0" });
    await hold(2800);
    if (!(await body()).includes("٢٢ شارع ٩")) throw new Error("address missing on the stylist dashboard");
    await hold(1600);
    await scroll(240, 1200);
  });
  done("كوافيرات الأفراد كاملة");

  // 10 ---------- platform dashboard ----------
  await must("platform dashboard", async () => {
    await logout();
    await login("01000000001");
    await page.goto(`${BASE}/admin`, { waitUntil: "networkidle0" });
    await hold(3000);
    await scroll(420, 1500);
    await scroll(420, 1400);
    await page.goto(`${BASE}/admin/requests`, { waitUntil: "networkidle0" });
    await hold(2200);
    await scroll(320, 1300);
    await page.goto(`${BASE}/admin/salons`, { waitUntil: "networkidle0" });
    await hold(2200);
    await scroll(320, 1300);
  });
  done("لوحة المنصة: الأرقام والاشتراكات والطلبات");
} catch {
  // the run stops at the first failed step; frames so far are kept for debugging
} finally {
  await sleep(400);
  await client.send("Page.stopScreencast").catch(() => {});
  await browser.close();
}

frames.sort((a, b) => a.at - b.at);
fs.writeFileSync("/tmp/touch-frames3.json", JSON.stringify(frames));
if (frames.length) {
  const lines: string[] = [];
  for (let i = 0; i < frames.length; i++) {
    const next = frames[i + 1]?.at ?? frames[i].at + 200;
    const dur = Math.max(0.05, Math.min(2, (next - frames[i].at) / 1000));
    lines.push(`file '${frames[i].file}'`, `duration ${dur.toFixed(3)}`);
  }
  lines.push(`file '${frames[frames.length - 1].file}'`);
  fs.writeFileSync("/tmp/touch-concat3.txt", lines.join("\n"));

  if (process.env.ASSEMBLE === "1") {
    execFileSync(
      "ffmpeg",
      [
        "-y", "-f", "concat", "-safe", "0", "-i", "/tmp/touch-concat3.txt",
        "-vf", "fps=30,scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=#200F17",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT,
      ],
      { stdio: "inherit" },
    );
  }
  const total = (frames[frames.length - 1].at - frames[0].at) / 1000;
  console.log(`frames=${frames.length} duration≈${total.toFixed(1)}s → ${OUT}`);
}
await db.$disconnect();
