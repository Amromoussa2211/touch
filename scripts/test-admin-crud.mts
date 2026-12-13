/**
 * Super-admin CRUD, end to end: add a salon with a map pin, add a stylist, add a
 * service, then check it shows up in the customer app and can be booked.
 */
import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu", "--lang=ar-EG"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const page = await browser.newPage();
const shot = async (n: string) => { await page.screenshot({ path: `/downloads/${n}.png`, fullPage: false }); return n; };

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

const out: any = {};
await login("01000000001");

// 1. the new-salon form
await page.goto(`${BASE}/admin/salons/new`, { waitUntil: "networkidle2" });
await sleep(4500);
await shot("admin-1-new-form");

// 1a. submit empty -> inline arabic errors, nothing created
const before = await db.salon.count();
await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.includes("إضافة الصالون")) as HTMLElement | undefined; b?.click(); });
await sleep(1500);
out.emptySubmit = {
  errors: await page.evaluate(() => Array.from(document.querySelectorAll("form span")).map((s) => s.textContent ?? "").filter((t) => t.includes("مطلوب") || t.includes("اختاري") || t.includes("حددي")).slice(0, 6)),
  created: (await db.salon.count()) - before,
};
await shot("admin-2-validation");

// 1b. fill it properly
const stamp = Date.now().toString().slice(-5);
const NAME = `صالون الاختبار ${stamp}`;
const NAME_EN = `Test Salon ${stamp}`;
async function fill(sel: string, val: string) {
  await page.evaluate((s) => { const el = document.querySelector(s) as HTMLInputElement | null; if (el) { el.value = ""; el.dispatchEvent(new Event("input", { bubbles: true })); } }, sel);
  await page.type(sel, val, { delay: 8 });
}
await fill('input[name="name"]', NAME);
await fill('input[name="nameEn"]', NAME_EN);
await fill('input[name="district"]', "المعادي");
await fill('input[name="districtEn"]', "Maadi");
await fill('input[name="address"]', "شارع ٩، المعادي، القاهرة");
await fill('input[name="addressEn"]', "9 Street, Maadi, Cairo");
await fill('input[name="phone"]', "01098765432");
await fill('input[name="tagline"]', "صالون تجريبي للاختبار");
await fill('input[name="taglineEn"]', "A test salon");
// cover photo: first thumbnail
await page.evaluate(() => { const b = document.querySelector('button[type="button"] img')?.closest("button") as HTMLElement | undefined; b?.click(); });
// map pin: click in the middle of the leaflet map
await page.evaluate(() => document.querySelector(".leaflet-container")?.scrollIntoView({ block: "center" }));
await sleep(2600); // the picker mounts leaflet after 1.8s
const box = await page.evaluate(() => { const el = document.querySelector(".leaflet-container") as HTMLElement; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
await page.mouse.click(box.x + box.w / 2, box.y + box.h / 2);
await sleep(1200);
out.pin = await page.evaluate(() => ({ lat: (document.querySelector('input[name="lat"]') as HTMLInputElement)?.value, lng: (document.querySelector('input[name="lng"]') as HTMLInputElement)?.value }));
await shot("admin-3-filled");

await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.includes("إضافة الصالون")) as HTMLElement | undefined; b?.click(); });
await sleep(5000);
out.afterCreate = page.url().replace(BASE, "");
const salon = await db.salon.findFirst({ where: { nameEn: NAME_EN }, include: { staff: true, services: true } });
out.created = salon ? { id: salon.id, slug: salon.slug, lat: salon.lat, lng: salon.lng, ownerId: !!salon.ownerId } : null;
await shot("admin-4-created");

if (!salon) { console.log(JSON.stringify(out, null, 2)); await browser.close(); await db.$disconnect(); process.exit(0); }

// 2. add a stylist
await fill('input[name="staffName"]', "سارة الاختبار");
await fill('input[name="staffNameEn"]', "Sara Test");
await fill('input[name="staffTitle"]', "رموش");
await fill('input[name="staffTitleEn"]', "Lashes");
await page.evaluate(() => { const imgs = Array.from(document.querySelectorAll('button[type="button"] img')); const b = imgs[imgs.length - 1]?.closest("button") as HTMLElement | undefined; b?.click(); });
await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.includes("إضافة الكوافيرة")) as HTMLElement | undefined; b?.scrollIntoView({ block: "center" }); b?.click(); });
await sleep(3500);
out.staffCount = await db.staffMember.count({ where: { salonId: salon.id } });
await shot("admin-5-staff-added");

// 3. add a service
await fill('input[name="svcName"]', "مانيكير الاختبار");
await fill('input[name="svcNameEn"]', "Test manicure");
await fill('input[name="svcPrice"]', "275");
await fill('input[name="svcMin"]', "45");
await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.includes("إضافة الخدمة")) as HTMLElement | undefined; b?.scrollIntoView({ block: "center" }); b?.click(); });
await sleep(3500);
const svc = await db.service.findFirst({ where: { salonId: salon.id } });
out.service = svc ? { name: svc.name, price: svc.price, min: svc.durationMin } : null;
await shot("admin-6-service-added");

// 4. does it show up for customers?
await page.goto(`${BASE}/search?q=${encodeURIComponent("Test Salon")}`, { waitUntil: "networkidle2" });
await sleep(4800);
out.inSearch = await page.evaluate(() => document.body.innerText.includes("Test Salon"));
out.priceFrom = (await db.salon.findUnique({ where: { id: salon.id }, select: { priceFrom: true } }))?.priceFrom;
await shot("admin-7-in-search");

// 5. book it
await page.goto(`${BASE}/salon/${salon.slug}/book`, { waitUntil: "networkidle2" });
await sleep(4800);
await page.evaluate(() => { const s = [...document.querySelectorAll("button")].find((b) => b.className.includes("h-[38px]")); (s as HTMLElement)?.click(); });
await sleep(400);
await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.includes("تأكيد الحجز")) as HTMLElement | undefined; b?.click(); });
await sleep(4000);
out.booked = page.url().replace(BASE, "");
out.bookingRow = await db.booking.findFirst({ where: { salonId: salon.id }, select: { id: true, status: true } });
await shot("admin-8-booked");

console.log(JSON.stringify(out, null, 2));
await browser.close();
await db.$disconnect();
