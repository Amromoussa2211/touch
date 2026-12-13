/**
 * Map picker on the home-service booking path: a real Leaflet map, tap / drag / GPS,
 * reverse geocoding into the address field, blocked submit without a pin,
 * and the coordinates actually landing in the database.
 *
 *   npx tsx scripts/test-map-picker.mts
 */
import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const db = new PrismaClient();

// an individual stylist who travels to the customer
const salon = await db.salon.findFirst({
  where: { type: "INDIVIDUAL", OR: [{ servicePlace: "CUSTOMER_PLACE" }, { servicePlace: "BOTH" }] },
  include: { services: true, owner: true },
});
if (!salon) throw new Error("no home-service stylist in the seed");
const customer = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
if (!customer) throw new Error("no customer in the seed");
console.log("salon:", salon.name, salon.slug, "| customer:", customer.phone);

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--lang=ar-EG"],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
const ctx = page.browserContext();
await ctx.overridePermissions(BASE, ["geolocation"]);
await page.setGeolocation({ latitude: 30.0626, longitude: 31.2497 }); // Cairo, Heliopolis-ish

async function login(phone: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
    if (i) {
      i.value = "";
      i.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await page.type('input[name="phone"]', phone, { delay: 30 });
  await sleep(200);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 25000 });
  const code = await page.evaluate(() => {
    const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
    return m ? m[1] : "";
  });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code, { delay: 60 });
  await sleep(200);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2200);
}

const shot = async (name: string) => {
  await page.screenshot({ path: `/downloads/${name}.png`, fullPage: false });
  return `/downloads/${name}.png`;
};

await login(customer.phone);

const bookUrl = `${BASE}/salon/${salon.slug}/book?service=${salon.services[0].id}`;
await page.goto(bookUrl, { waitUntil: "networkidle0" });
await sleep(4800); // the app splash
const report: any = { bookUrl: bookUrl.replace(BASE, "") };

// 0. the map is really there
const mapBox = await page.evaluate(() => {
  const el = document.querySelector(".leaflet-container") as HTMLElement | null;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height, tiles: document.querySelectorAll(".leaflet-tile").length };
});
report.map = mapBox;
if (!mapBox) throw new Error("no leaflet map on the booking page");

// 1. submit with nothing picked -> blocked, Arabic message, no navigation
const before = page.url();
await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.includes("تأكيد الحجز")) as HTMLElement | undefined;
  b?.scrollIntoView({ block: "center" });
  b?.click();
});
await sleep(900);
const guard = await page.evaluate(() => {
  const t = document.body.innerText;
  return {
    stillHere: location.pathname.endsWith("/book"),
    saysPickPin: t.includes("حددي مكانك على الخريطة"),
  };
});
report.blockedWithoutPin = { url: page.url().replace(BASE, ""), sameAsBefore: page.url() === before, ...guard };
report.shotBlocked = await shot("map-1-blocked-no-pin");

// 2. tap on the map -> pin + reverse geocoded address
// bring the map fully into view first: the submit bar is fixed over the bottom of the screen
await page.evaluate(() => document.querySelector(".leaflet-container")?.scrollIntoView({ block: "center" }));
await sleep(700);
const box2 = await page.evaluate(() => {
  const el = document.querySelector(".leaflet-container") as HTMLElement;
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
});
report.mapAfterScroll = box2;
await page.mouse.click(box2.x + box2.w / 2 + 20, box2.y + box2.h / 2 + 10);
await sleep(3500);
const afterTap = await page.evaluate(() => {
  const a = document.querySelector('input[name="address"]') as HTMLInputElement | null;
  const lat = document.querySelector('input[name="lat"]') as HTMLInputElement | null;
  const lng = document.querySelector('input[name="lng"]') as HTMLInputElement | null;
  const t = document.body.innerText;
  return { address: a?.value ?? "", lat: lat?.value ?? "", lng: lng?.value ?? "", picked: t.includes("اتحدد المكان") };
});
report.afterTap = afterTap;

// 3. GPS button -> coordinates move to the mocked device position
const gps = await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.includes("موقعي الحالي")) as HTMLElement | undefined;
  b?.scrollIntoView({ block: "center" });
  b?.click();
  return !!b;
});
await sleep(4000);
const afterGps = await page.evaluate(() => {
  const lat = document.querySelector('input[name="lat"]') as HTMLInputElement | null;
  const lng = document.querySelector('input[name="lng"]') as HTMLInputElement | null;
  const a = document.querySelector('input[name="address"]') as HTMLInputElement | null;
  return { lat: lat?.value ?? "", lng: lng?.value ?? "", address: a?.value ?? "" };
});
report.gps = { clicked: gps, ...afterGps };
report.shotGps = await shot("map-2-gps-and-address");

// 4. a full address, then submit
await page.evaluate(() => {
  const a = document.querySelector('input[name="address"]') as HTMLInputElement | null;
  if (a) {
    a.value = "";
    a.dispatchEvent(new Event("input", { bubbles: true }));
  }
});
await page.type('input[name="address"]', "شارع ٩ المعادي، عمارة ١٢، الدور الثالث، شقة ٧", { delay: 12 });
await sleep(300);

// pick a free slot so the submit can go through
const picked = await page.evaluate(() => {
  const slot = [...document.querySelectorAll("button")].find((b) => b.className.includes("h-[38px]") && !b.hasAttribute("disabled")) as HTMLElement | undefined;
  slot?.scrollIntoView({ block: "center" });
  slot?.click();
  return slot ? (slot.textContent ?? "").trim() : "";
});
report.slot = picked;
await sleep(400);
await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((x) => x.textContent?.includes("تأكيد الحجز")) as HTMLElement | undefined;
  b?.scrollIntoView({ block: "center" });
  b?.click();
});
await sleep(5000);
report.afterSubmit = page.url().replace(BASE, "");
report.shotDone = await shot("map-3-booked");

// 5. what actually landed in the database
const saved = await db.booking.findFirst({
  where: { salonId: salon.id, customerId: customer.id },
  orderBy: { createdAt: "desc" },
  select: { id: true, address: true, lat: true, lng: true, startsAt: true },
});
report.saved = saved;

console.log(JSON.stringify(report, null, 2));
await browser.close();
await db.$disconnect();
