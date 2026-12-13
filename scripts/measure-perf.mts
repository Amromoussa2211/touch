/**
 * Real numbers for the "the app is slow" complaint: FCP, LCP, TTFB, DOM ready,
 * JS/CSS/image weight and the slowest resources, on a phone-sized viewport.
 *
 *   npx tsx scripts/measure-perf.mts [label]
 */
import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const label = process.argv[2] ?? "run";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const db = new PrismaClient();

const salon = await db.salon.findFirst({ where: { type: "INDIVIDUAL" }, include: { services: true } });
const customer = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--lang=ar-EG"],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
// a slow-ish phone on 4G, which is what the complaint is about
const cdp = await page.createCDPSession();
await cdp.send("Network.enable");
await cdp.send("Network.emulateNetworkConditions", {
  offline: false,
  latency: 70,
  downloadThroughput: (1.6 * 1024 * 1024) / 8,
  uploadThroughput: (750 * 1024) / 8,
});
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
// cold-ish load every time: the complaint is about the first visit, not a warm cache
await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });

async function login(phone: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
    if (i) {
      i.value = "";
      i.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await page.type('input[name="phone"]', phone, { delay: 20 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 30000 });
  const code = await page.evaluate(() => {
    const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
    return m ? m[1] : "";
  });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code, { delay: 40 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2500);
}

const results: any[] = [];
async function measure(path: string, name: string) {
  await page.goto(`${BASE}${path}`, { waitUntil: "networkidle2" });
  await sleep(5200); // let the splash go and the page settle
  const m = await page.evaluate(`(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const paints = performance.getEntriesByType("paint");
    const res = performance.getEntriesByType("resource");
    const sum = (f) => res.filter(f).reduce((a, r) => a + (r.transferSize || 0), 0);
    const slow = res
      .map((r) => ({ url: r.name.replace(location.origin, ""), ms: Math.round(r.duration), kb: Math.round((r.transferSize || 0) / 1024) }))
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 5);
    return {
      ttfb: Math.round(nav.responseStart),
      domReady: Math.round(nav.domContentLoadedEventEnd),
      load: Math.round(nav.loadEventEnd),
      fcp: Math.round((paints.find((p) => p.name === "first-contentful-paint") || {}).startTime || 0),
      lcp: Math.round(window.__lcp || 0),
      transferKB: Math.round(res.reduce((a, r) => a + (r.transferSize || 0), 0) / 1024),
      jsKB: Math.round(sum((r) => r.initiatorType === "script") / 1024),
      imgKB: Math.round(sum((r) => r.initiatorType === "img") / 1024),
      cssKB: Math.round(sum((r) => r.initiatorType === "link") / 1024),
      requests: res.length,
      slow,
    };
  })()`);
  results.push({ name, path, ...m });
}

// LCP is only observable through an observer, so install one before each navigation
await page.evaluateOnNewDocument(() => {
  (window as any).__lcp = 0;
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) (window as any).__lcp = e.startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
});

await login(customer!.phone);
await measure("/", "الرئيسية");
await measure("/search?q=شعر", "البحث");
await measure(`/salon/${salon!.slug}`, "تفاصيل صالون");
await measure(`/salon/${salon!.slug}/book?service=${salon!.services[0].id}`, "الحجز");
await measure("/bookings", "حجوزاتي");
await measure("/account", "حسابي");

const out = { label, at: new Date().toISOString(), results };
await import("node:fs").then((fs) => fs.writeFileSync(`/tmp/perf-${label}.json`, JSON.stringify(out, null, 2)));
console.log("\n" + ["screen", "ttfb", "fcp", "lcp", "dom", "load", "kb", "jsKB", "imgKB", "req"].join("\t"));
for (const r of results) console.log([r.name, r.ttfb, r.fcp, r.lcp, r.domReady, r.load, r.transferKB, r.jsKB, r.imgKB, r.requests].join("\t"));
await browser.close();
await db.$disconnect();
