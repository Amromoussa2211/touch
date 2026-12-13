/**
 * Multi-country checks: the map shows the country you picked, prices carry the right currency,
 * and sorting by price never mixes currencies.
 *
 *   npx tsx scripts/verify6.mts
 */
import { PrismaClient } from "@prisma/client";
import puppeteer from "puppeteer-core";
import { createHmac } from "node:crypto";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const results: { name: string; ok: boolean; detail?: string }[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

const byCountry = await db.salon.groupBy({
  by: ["country", "currency"],
  where: { status: "APPROVED", hiddenFromSearch: false, isSuspended: false },
  _count: { _all: true },
});
const counts: Record<string, number> = {};
for (const row of byCountry) counts[row.country] = (counts[row.country] ?? 0) + row._count._all;
console.log("seeded:", JSON.stringify(counts));

// 1. every country prices in exactly one currency, and price sorting stays inside it
for (const [country, currency] of [["EG", "EGP"], ["SA", "SAR"], ["AE", "AED"], ["CY", "EUR"]] as const) {
  const rows = await db.salon.findMany({
    where: { country, status: "APPROVED", hiddenFromSearch: false },
    orderBy: { priceFrom: "asc" },
    select: { currency: true, priceFrom: true },
  });
  const oneCurrency = rows.every((r) => r.currency === currency);
  const ascending = rows.every((r, i) => i === 0 || rows[i - 1].priceFrom <= r.priceFrom);
  check(`${country}: كل الأسعار بـ${currency} والترتيب تصاعدي`, oneCurrency && ascending, `${rows.length} صالون`);
}

const u = await db.user.findUnique({ where: { phone: "01000000003" } });
const payload = Buffer.from(JSON.stringify({ userId: u!.id, role: u!.role, name: u!.name, phone: u!.phone })).toString("base64url");
const sig = createHmac("sha256", process.env.SESSION_SECRET ?? "dev-only-secret").update(payload).digest("base64url");

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.evaluateOnNewDocument(() => {
  try {
    sessionStorage.setItem("touch_splash_seen", "1");
  } catch {}
});
await browser.setCookie({ name: "touch_session", value: `${payload}.${sig}`, domain: "127.0.0.1", path: "/", httpOnly: true });

// 2. the map drops one pin per salon of the chosen country
for (const [code, label] of [["EG", "مصر"], ["SA", "السعودية"], ["AE", "الإمارات"], ["CY", "قبرص"]] as const) {
  await page.goto(`${BASE}/map?country=${code}`, { waitUntil: "networkidle2" });
  await sleep(2500);
  const pins = await page.evaluate(() => document.querySelectorAll(".leaflet-marker-icon").length);
  const expected = counts[code] ?? 0;
  check(`خريطة ${label} بتعرض صالوناتها (${expected})`, pins === expected, `${pins} pin`);
}

// 3. a foreign salon card shows its own currency
await page.goto(`${BASE}/map?country=AE`, { waitUntil: "networkidle2" });
await sleep(2000);
const aeText = await page.evaluate(() => document.body.innerText);
check("بطاقة صالون إماراتي بالسعر بالدرهم", aeText.includes("د.إ"), "");

await page.goto(`${BASE}/salon/layla-beauty`, { waitUntil: "networkidle0" });
const egText = await page.evaluate(() => document.body.innerText);
check("صالون مصري لسه بالجنيه", egText.includes("ج.م") && !egText.includes("د.إ"));

await browser.close();
await db.$disconnect();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
