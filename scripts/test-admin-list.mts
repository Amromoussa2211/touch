/** The admin list controls, on a real 390px viewport: tap targets, edit, hide, show, suspend. */
import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu", "--lang=ar-EG"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const page = await browser.newPage();
const out: any = {};

async function login(phone: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null; if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
  await page.type('input[name="phone"]', phone, { delay: 15 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 30000 });
  const code = await page.evaluate(() => { const m = document.body.innerText.match(/(\d{6})/); return m ? m[1] : ""; });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code, { delay: 30 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2200);
}
await login("01000000001");

// a salon with no subscription row - the case that used to throw
let salon = await db.salon.findFirst({ where: { slug: { startsWith: "test-salon" } }, include: { subscription: true } });
if (!salon) {
  salon = await db.salon.findFirst({ include: { subscription: true } });
}
out.target = { id: salon!.id, name: salon!.name, hasSubscription: !!salon!.subscription, hidden: salon!.hiddenFromSearch, suspended: salon!.isSuspended };

await page.goto(`${BASE}/admin/salons`, { waitUntil: "networkidle2" });
await sleep(4200);
out.tapTargets = await page.evaluate(() => {
  const btns = Array.from(document.querySelectorAll("a,button")).filter((b) => ["تعديل", "إخفاء", "إظهار", "إيقاف", "رجّعيه"].includes((b.textContent ?? "").trim()));
  const rects = btns.map((b) => { const r = b.getBoundingClientRect(); return { t: (b.textContent ?? "").trim(), h: Math.round(r.height), w: Math.round(r.width), y: Math.round(r.y), x: Math.round(r.x) }; });
  // overlaps inside the same row
  let overlaps = 0;
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    if (Math.abs(a.y - b.y) < 4 && a.x < b.x + b.w && b.x < a.x + a.w) overlaps++;
  }
  return { count: rects.length, minHeight: Math.min(...rects.map((r) => r.h)), overlaps, sample: rects.slice(0, 3) };
});
await page.screenshot({ path: "/downloads/admin-list-1-rows.png", fullPage: false });

// --- edit the name from the list button
await page.evaluate((id) => { const a = Array.from(document.querySelectorAll('a')).find((x) => x.getAttribute("href") === `/admin/salons/${id}`) as HTMLElement; a?.click(); }, salon!.id);
await sleep(3500);
out.editOpened = page.url().replace(BASE, "");
const NEW = `صالون معدّل ${Date.now().toString().slice(-4)}`;
await page.evaluate(() => { const i = document.querySelector('input[name="name"]') as HTMLInputElement; i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); });
await page.type('input[name="name"]', NEW, { delay: 10 });
await page.evaluate(() => { const b = Array.from(document.querySelectorAll("button")).find((x) => x.textContent?.includes("حفظ التعديلات")) as HTMLElement; b?.scrollIntoView({ block: "center" }); b?.click(); });
await sleep(3500);
out.savedName = (await db.salon.findUnique({ where: { id: salon!.id }, select: { name: true } }))?.name;
out.nameMatches = out.savedName === NEW;
await page.screenshot({ path: "/downloads/admin-list-2-edited.png", fullPage: false });

// --- hide: gone from search, still in the admin list
await page.goto(`${BASE}/admin/salons`, { waitUntil: "networkidle2" });
await sleep(4000);
await page.evaluate((id) => {
  const row = Array.from(document.querySelectorAll("form")).find((f) => (f.querySelector('input[name="id"]') as HTMLInputElement)?.value === id && f.querySelector("button")?.textContent?.includes("إخفاء")) as HTMLFormElement | undefined;
  (row?.querySelector("button") as HTMLElement)?.click();
}, salon!.id);
await sleep(4000);
const hidden = await db.salon.findUnique({ where: { id: salon!.id }, select: { hiddenFromSearch: true } });
out.afterHide = { hiddenInDb: hidden?.hiddenFromSearch, stillInAdmin: await page.evaluate(() => document.body.innerText.includes("صالون معدّل") || document.body.innerText.includes("Test Salon")) };
await page.screenshot({ path: "/downloads/admin-list-3-hidden.png", fullPage: false });

const searchPage = await page.goto(`${BASE}/search?q=${encodeURIComponent(NEW)}`, { waitUntil: "networkidle2" });
await sleep(4500);
out.inSearchWhileHidden = await page.evaluate(() => document.body.innerText.includes("معدّل"));

// --- show again
await page.goto(`${BASE}/admin/salons`, { waitUntil: "networkidle2" });
await sleep(4000);
await page.evaluate((id) => {
  const row = Array.from(document.querySelectorAll("form")).find((f) => (f.querySelector('input[name="id"]') as HTMLInputElement)?.value === id && f.querySelector("button")?.textContent?.includes("إظهار")) as HTMLFormElement | undefined;
  (row?.querySelector("button") as HTMLElement)?.click();
}, salon!.id);
await sleep(4000);
out.afterShow = (await db.salon.findUnique({ where: { id: salon!.id }, select: { hiddenFromSearch: true } }))?.hiddenFromSearch;
await page.goto(`${BASE}/search?q=${encodeURIComponent(NEW)}`, { waitUntil: "networkidle2" });
await sleep(4500);
out.inSearchAfterShow = await page.evaluate(() => document.body.innerText.includes("معدّل"));
await page.screenshot({ path: "/downloads/admin-list-4-visible-again.png", fullPage: false });

// --- suspend the salon that has no subscription row (used to throw)
await page.goto(`${BASE}/admin/salons`, { waitUntil: "networkidle2" });
await sleep(4000);
const beforeSuspend = await page.evaluate(() => document.body.innerText.length);
await page.evaluate((id) => {
  const row = Array.from(document.querySelectorAll("form")).find((f) => (f.querySelector('input[name="id"]') as HTMLInputElement)?.value === id && f.querySelector('input[name="suspend"]')) as HTMLFormElement | undefined;
  (row?.querySelector("button") as HTMLElement)?.click();
}, salon!.id);
await sleep(4500);
const after = await db.salon.findUnique({ where: { id: salon!.id }, select: { isSuspended: true } });
out.suspend = { inDb: after?.isSuspended, pageStillRenders: (await page.evaluate(() => document.body.innerText.length)) > beforeSuspend / 2, url: page.url().replace(BASE, "") };
await page.screenshot({ path: "/downloads/admin-list-5-suspended.png", fullPage: false });

console.log(JSON.stringify(out, null, 2));
await browser.close();
await db.$disconnect();
