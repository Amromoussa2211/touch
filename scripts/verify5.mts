/**
 * Gate 2 — the home-service address is private.
 * It must be visible only to the customer who booked and to the approved stylist the booking
 * belongs to. Not to another customer, not to another salon, not on a public page, not from an API.
 *
 *   npx tsx scripts/verify5.mts
 */
import { PrismaClient } from "@prisma/client";
import puppeteer from "puppeteer-core";
import { createHmac } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const results: { name: string; ok: boolean; detail?: string }[] = [];
const check = (name: string, ok: boolean, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
};

function tokenFor(u: { id: string; role: string; name: string; phone: string }) {
  const payload = Buffer.from(JSON.stringify({ userId: u.id, role: u.role, name: u.name, phone: u.phone })).toString("base64url");
  const sig = createHmac("sha256", process.env.SESSION_SECRET ?? "dev-only-secret").update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

// a real home-service booking: the one the stylist checks left behind
const booking = await db.booking.findFirst({
  where: { address: { not: null }, salon: { type: "INDIVIDUAL" } },
  orderBy: { createdAt: "desc" },
  include: { salon: { include: { owner: true } }, customer: true },
});
if (!booking) throw new Error("no home-service booking found — run scripts/verify4.mjs first");
const address: string = booking.address!;
// skip the district the customer typed at signup: the street part is the private bit
const street = address.replace(booking.customer.district ?? "", "").trim();
const marker = (street.length >= 10 ? street : address).slice(0, 12);

const otherCustomer = await db.user.findUnique({ where: { phone: "01000000003" } });
const otherOwner = await db.user.findUnique({ where: { phone: "01000000002" } });
const stylist = booking.salon.owner!;
console.log(`booking ${booking.id} · stylist ${stylist.name} · customer ${booking.customer.name} · "${marker}…"`);

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});

async function asPage(user: { id: string; role: string; name: string; phone: string } | null) {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(() => {
    try {
      sessionStorage.setItem("touch_splash_seen", "1");
    } catch {}
  });
  if (user) await browser.setCookie({ name: "touch_session", value: tokenFor(user), domain: "127.0.0.1", path: "/", httpOnly: true });
  return page;
}
const body = (p: any) => p.evaluate(() => document.body.innerText);

// 1. the customer who booked sees her own address
{
  const page = await asPage(booking.customer);
  await page.goto(`${BASE}/booking/${booking.id}`, { waitUntil: "networkidle0" });
  check("صاحبة الحجز بتشوف عنوانها", (await body(page)).includes(marker));
  await page.close();
  for (const c of await browser.cookies()) await browser.deleteCookie(c);
}

// 2. the approved stylist assigned to it sees it
{
  const page = await asPage(stylist);
  await page.goto(`${BASE}/owner`, { waitUntil: "networkidle0" });
  const dashboard = await body(page);
  await page.goto(`${BASE}/owner?tab=upcoming`, { waitUntil: "networkidle0" });
  const upcoming = await body(page);
  await page.goto(`${BASE}/owner/customers/${booking.customerId}`, { waitUntil: "networkidle0" });
  const file = await body(page);
  check("الكوافيرة المسند لها الحجز بتشوف العنوان", dashboard.includes(marker) || upcoming.includes(marker) || file.includes(marker));
  await page.close();
  for (const c of await browser.cookies()) await browser.deleteCookie(c);
}

// 3. another customer cannot open the booking, and her own lists never carry that address
{
  const page = await asPage(otherCustomer!);
  await page.goto(`${BASE}/booking/${booking.id}`, { waitUntil: "networkidle0" });
  check("عميلة تانية ما بتفتحش الحجز", !page.url().includes(`/booking/${booking.id}`), page.url().replace(BASE, ""));
  await page.goto(`${BASE}/bookings`, { waitUntil: "networkidle0" });
  check("عنوان الكوافيرة التانية مش في «حجوزاتي»", !(await body(page)).includes(marker));
  await page.close();
  for (const c of await browser.cookies()) await browser.deleteCookie(c);
}

// 4. another salon owner cannot see it
{
  const page = await asPage(otherOwner!);
  await page.goto(`${BASE}/owner/customers/${booking.customerId}`, { waitUntil: "networkidle0" });
  const otherFile = await body(page);
  await page.goto(`${BASE}/owner`, { waitUntil: "networkidle0" });
  const otherDash = await body(page);
  check("صالون تاني ما بيشوفش العنوان", !otherFile.includes(marker) && !otherDash.includes(marker));
  await page.close();
  for (const c of await browser.cookies()) await browser.deleteCookie(c);
}

// 5. nothing public carries it
{
  const page = await asPage(null);
  await page.goto(`${BASE}/booking/${booking.id}`, { waitUntil: "networkidle0" });
  check("زائر مش مسجل ما بيشوفش الحجز", !page.url().includes(`/booking/${booking.id}`));
  await page.goto(`${BASE}/salon/${booking.salon.slug}`, { waitUntil: "networkidle0" });
  check("صفحة الكوافيرة العامة مش فيها عنوان العميلة", !(await body(page)).includes(marker));
  await page.close();
}

await browser.close();

// 6. no API route can hand out a booking or an address
{
  const routes: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === "route.ts") routes.push(full);
    }
  };
  walk("src/app");
  const leaky = routes.filter((f) => {
    const src = fs.readFileSync(f, "utf8");
    return /booking|address/i.test(src);
  });
  check("مفيش API بيرجّع حجوزات أو عناوين", leaky.length === 0, leaky.join(", ") || `${routes.length} route handlers checked`);
}

await db.$disconnect();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
