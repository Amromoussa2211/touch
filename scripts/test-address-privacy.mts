/**
 * Item 5: who can read a home-service address?
 * The assigned stylist and the super admin only - and it must not come back in any payload
 * for anyone else (page HTML or the RSC flight data Next ships with it).
 *
 *   npx tsx scripts/test-address-privacy.mts
 */
import puppeteer, { type Page } from "puppeteer-core";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const db = new PrismaClient();

const home = await db.booking.findFirst({
  where: { address: { not: null } },
  include: { salon: { include: { owner: true } }, customer: true },
});
if (!home) throw new Error("no home-service booking in the seed");
const needle = home.address!.split("،").pop()!.trim();
const other = await db.salon.findFirst({ where: { slug: "layla-beauty" }, include: { owner: true } });
console.log("home booking:", home.id, "| salon:", home.salon.name, "| assigned owner:", home.salon.owner.phone);
console.log("address in DB:", JSON.stringify(home.address), "| needle:", needle);

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--lang=ar-EG"],
  defaultViewport: { width: 540, height: 960, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();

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
  await sleep(300);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 25000 });
    const demoCode = await page.evaluate(() => {
    const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
    return m ? m[1] : "";
  });
await page.focus('input[maxlength="1"]');
  await page.keyboard.type(demoCode, { delay: 100 });
  await sleep(300);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2000);
}

async function logout() {
  for (const c of await page.cookies()) await page.deleteCookie(c);
}

async function probe(path: string) {
  const res = await page.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
  const html = await page.content();
  // Next serialises server props into the flight payload; search the whole document
  const hasAddress = html.includes(needle);
  return { path, status: res?.status() ?? 0, finalUrl: page.url().replace(BASE, ""), leaksAddress: hasAddress };
}

const report: any[] = [];

// 1. the assigned stylist
await login(home.salon.owner.phone);
report.push({ who: "الكوافيرة المعيّنة (صاحبة الصالون)", ...(await probe("/owner")) });
await logout();

// 2. another stylist (owner of a different salon)
await login(other!.owner.phone);
report.push({ who: "كوافيرة تانية (صالون ليلى بيوتي)", ...(await probe("/owner")) });
report.push({ who: "كوافيرة تانية", ...(await probe(`/booking/${home.id}`)) });
report.push({ who: "كوافيرة تانية", ...(await probe(`/owner/customers/${home.customerId}`)) });
await logout();

// 3. another customer
await login("01012345671");
report.push({ who: "عميلة تانية", ...(await probe(`/booking/${home.id}`)) });
report.push({ who: "عميلة تانية", ...(await probe("/bookings")) });
await logout();

// 4. the super admin
await login("01000000001");
report.push({ who: "الإدارة (super admin)", ...(await probe("/admin")) });
await logout();

console.log(JSON.stringify(report, null, 1));
await browser.close();
await db.$disconnect();
