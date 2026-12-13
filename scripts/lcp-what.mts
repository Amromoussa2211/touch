import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const db = new PrismaClient();
const customer = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu", "--lang=ar-EG"], defaultViewport: { width: 390, height: 844, isMobile: true, hasTouch: true } });
const page = await browser.newPage();
const cdp = await page.createCDPSession();
await cdp.send("Network.enable");
await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 70, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
await page.evaluateOnNewDocument(`(() => {
  window.__lcpEl = null;
  new PerformanceObserver((l) => {
    const es = l.getEntries();
    const e = es[es.length - 1];
    window.__lcpEl = { time: Math.round(e.startTime), size: e.size, tag: e.element ? e.element.tagName : "?", src: e.element ? (e.element.currentSrc || e.element.src || "").slice(0, 160) : "", cls: e.element ? (e.element.className || "").toString().slice(0, 120) : "", text: e.element ? (e.element.innerText || "").slice(0, 80) : "" };
  }).observe({ type: "largest-contentful-paint", buffered: true });
})()`);
async function login(phone: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null; if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
  await page.type('input[name="phone"]', phone, { delay: 20 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 30000 });
  const code = await page.evaluate(() => { const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/); return m ? m[1] : ""; });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code, { delay: 40 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2500);
}
await login(customer!.phone);
for (const p of ["/", "/search?q=شعر"]) {
  await page.goto(`${BASE}${p}`, { waitUntil: "networkidle2" });
  await sleep(5200);
  console.log(p, JSON.stringify(await page.evaluate(() => (window as any).__lcpEl)));
  const imgs = await page.evaluate(`(() => Array.from(document.images).map(i => ({ src: i.currentSrc.replace(location.origin,""), nw: i.naturalWidth, w: Math.round(i.getBoundingClientRect().width), loading: i.loading })).filter(x => x.w > 100).slice(0,6))()`);
  console.log("  images:", JSON.stringify(imgs));
  const bgs = await page.evaluate(`(() => Array.from(document.querySelectorAll("*")).map(e => getComputedStyle(e).backgroundImage).filter(b => b && b !== "none" && b.includes("url(")).map(b => b.slice(0,120)).slice(0,6))()`);
  console.log("  css bg:", JSON.stringify(bgs));
}
await browser.close();
await db.$disconnect();
