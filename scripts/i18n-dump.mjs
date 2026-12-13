/**
 * Reports Arabic UI text still visible when the app runs in English.
 * Data (salon/customer/service names) is expected to stay Arabic and is filtered out.
 * Usage: NEXT_PUBLIC_I18N_READY=1 node scripts/scan-i18n.mjs [baseUrl]
 */
import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
import { writeFileSync } from "node:fs";

const BASE = process.argv[2] ?? "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const salons = await db.salon.findMany({ select: { name: true, district: true } });
const services = await db.service.findMany({ select: { name: true, note: true } });
const users = await db.user.findMany({ select: { name: true } });
const offers = await db.offer.findMany({ select: { title: true, subtitle: true, badge: true } });
const staff = await db.staffMember.findMany({ select: { name: true, title: true } });
const notes = await db.customerNote.findMany({ select: { text: true } });

const data = new Set();
for (const s of salons) { data.add(s.name); data.add(s.name.replace("صالون ", "")); data.add(s.district); }
for (const s of services) { data.add(s.name); if (s.note) data.add(s.note); }
for (const u of users) data.add(u.name);
for (const o of offers) { data.add(o.title); data.add(o.subtitle); data.add(o.badge); }
for (const st of staff) { data.add(st.name); data.add(st.title); }
for (const n of notes) data.add(n.text);
for (const extra of ["Touch", "لمسة", "MRR", "VIP", "OTP", "EGP", "INV", "كارت", "بطاقة"]) data.add(extra);

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu"],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.setCookie({ name: "touch_locale", value: "en", domain: "127.0.0.1", path: "/" });

async function login(phone) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]'); if (i) i.value = ""; });
  await page.type('input[name="phone"]', phone);
  await page.evaluate(() => document.querySelector("form button[type=submit], form button:not([type])")?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 20000 });
  // the code is random per request; demo mode prints it on the screen
  const code = await page.evaluate(() => {
    const m = document.body.innerText.match(/(\d{6})/);
    return m ? m[1] : "";
  });
  if (!code) throw new Error("no demo code on the OTP screen");
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code);
  await sleep(200);
  await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
  await sleep(1800);
}

async function scan(route) {
  await page.goto(`${BASE}${route}`, { waitUntil: "networkidle0" });
  await sleep(250);
  const chunks = await page.evaluate(() => {
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p || p.closest("script,style")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    while ((n = walker.nextNode())) {
      const t = (n.textContent || "").trim();
      if (t && /[\u0600-\u06FF]/.test(t)) out.push(t);
    }
    return out;
  });
  // strict: a chunk only passes when it *is* a data value (a salon name, a district, a person).
  // Substring stripping used to hide real UI text that happened to contain a data word.
  const leftovers = [];
  for (const c of chunks) {
    const flat = c.replace(/\s+/g, " ").trim();
    if (!/[\u0600-\u06FF]/.test(flat)) continue;
    const parts = flat.split(/[\u060C\u061B\u061F·|,،\-–—:()\[\]«»"'\/]+/).map((x) => x.trim()).filter(Boolean);
    const onlyData = parts.length > 0 && parts.every((p) => data.has(p) || p.length === 1 || /^[\d\s%]+$/.test(p));
    if (!onlyData) leftovers.push(flat.slice(0, 70));
  }
  return leftovers;
}

const routes = [
  ["/welcome", null], ["/login", null], ["/notifications", null],
  ["/", "01000000003"], ["/search?cat=SPA", "01000000003"], ["/map?cat=SPA", "01000000003"],
  ["/salon/layla-beauty", "01000000003"], ["/salon/layla-beauty/book", "01000000003"],
  ["/bookings", "01000000003"], ["/account", "01000000003"],
  ["/owner", "01000000002"], ["/owner/customers", "01000000002"], ["/owner/subscription", "01000000002"],
  ["/owner/card", "01000000002"],
  ["/admin", "01000000001"], ["/admin/salons", "01000000001"], ["/admin/invoices", "01000000001"],
  ["/admin/commissions", "01000000001"], ["/admin/revenue", "01000000001"], ["/admin/model", "01000000001"],
  ["/admin/users", "01000000001"],
  ["/shop", "01000000003"], ["/cart", "01000000003"], ["/orders", "01000000003"],
  ["/owner/products", "01000000002"], ["/owner/orders", "01000000002"],
  ["/admin/products", "01000000001"], ["/admin/orders", "01000000001"],
];

let current = null;
let total = 0;
const all = [];
for (const [route, phone] of routes) {
  if (phone && phone !== current) {
    await page.deleteCookie(...(await page.cookies()));
    await page.setCookie({ name: "touch_locale", value: "en", domain: "127.0.0.1", path: "/" });
    await login(phone);
    current = phone;
  }
  const left = await scan(route);
  total += left.length;
  all.push({ route, strings: [...new Set(left)] });
  console.log(`${left.length === 0 ? "OK  " : "TODO"} ${route}  (${left.length})`);
}
const uniq = [...new Set(all.flatMap((a) => a.strings))].sort();
writeFileSync("/tmp/i18n-missing.json", JSON.stringify({ total, unique: uniq.length, all }, null, 1));
console.log(`\ntotal ${total} / unique ${uniq.length}`);
await browser.close();
await db.$disconnect();
