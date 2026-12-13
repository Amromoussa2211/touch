/**
 * Real screenshots of the running app for the three roles.
 * Usage: node scripts/shots.mjs [baseUrl] [outDir]
 * Requires the app to be running (npm run build && npm start).
 */
import puppeteer from "puppeteer-core";
import fs from "node:fs";

const BASE = process.argv[2] ?? "http://127.0.0.1:3100";
const OUT = process.argv[3] ?? "shots";
fs.mkdirSync(OUT, { recursive: true });

const CUSTOMER = { phone: "01000000003" };
const OWNER = { phone: "01000000002" };
const ADMIN = { phone: "01000000001" };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function clickText(page, text) {
  const ok = await page.evaluate((t) => {
    const els = [...document.querySelectorAll("button, a")];
    const el = els.find((e) => (e.textContent || "").replace(/\s+/g, " ").includes(t));
    if (el) {
      el.click();
      return true;
    }
    return false;
  }, text);
  if (!ok) throw new Error(`not found: ${text}`);
  await sleep(700);
}

async function login(page, phone) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    const i = document.querySelector('input[name="phone"]');
    if (i) i.value = "";
  });
  await page.type('input[name="phone"]', phone);
  await clickText(page, "ابعتي الكود");
  await page.waitForSelector('input[inputmode="numeric"]', { timeout: 10000 });
  const boxes = await page.$$('input[maxlength="1"]');
  for (const b of boxes) await b.click();
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type("1111");
  await sleep(300);
  await clickText(page, "تأكيد");
  await sleep(1200);
}

async function shot(page, name) {
  await sleep(450);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  console.log("shot", name, page.url());
}

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--force-device-scale-factor=2", "--font-render-hinting=none", "--lang=ar-EG"],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});

try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("PAGE ERROR:", e.message));

  // ---------- customer ----------
  await login(page, CUSTOMER.phone);
  await shot(page, "c1-home");
  await page.goto(`${BASE}/search?cat=SPA`, { waitUntil: "networkidle0" });
  await shot(page, "c2-search");
  await page.goto(`${BASE}/map?cat=SPA`, { waitUntil: "networkidle0" });
  await shot(page, "c3-map");
  await page.goto(`${BASE}/salon/nile-spa`, { waitUntil: "networkidle0" });
  await shot(page, "c4-spa-profile");
  await page.goto(`${BASE}/salon/layla-beauty`, { waitUntil: "networkidle0" });
  await shot(page, "c5-salon-profile");
  await page.goto(`${BASE}/salon/layla-beauty/book`, { waitUntil: "networkidle0" });
  await shot(page, "c6-booking");
  // pick the 3rd time slot and submit -> real booking request
  const slotInfo = await page.evaluate(() => {
    const btns = [...document.querySelectorAll("form button[type=button]")];
    const slots = btns.filter((b) => /\d{1,2}:\d{2}/.test((b.textContent || "").trim()));
    if (slots[2]) slots[2].click();
    return { count: slots.length, labels: slots.slice(0, 4).map((b) => b.textContent.trim()) };
  });
  console.log("slots", JSON.stringify(slotInfo));
  await sleep(400);
  const submitState = await page.evaluate(() => {
    const b = [...document.querySelectorAll("button[type=submit]")].find((x) => (x.textContent || "").includes("تأكيد"));
    return { found: !!b, disabled: b?.disabled, hidden: document.querySelector('input[name="startsAt"]')?.value };
  });
  console.log("submit", JSON.stringify(submitState));
  await clickText(page, "تأكيد الحجز على واتساب");
  await sleep(1500);
  await shot(page, "c7-confirm");
  await page.goto(`${BASE}/bookings`, { waitUntil: "networkidle0" });
  await shot(page, "c8-bookings");
  await page.goto(`${BASE}/account`, { waitUntil: "networkidle0" });
  await shot(page, "c9-account");

  // ---------- owner ----------
  await page.deleteCookie(...(await page.cookies()));
  await login(page, OWNER.phone);
  await shot(page, "o1-dashboard");
  await page.goto(`${BASE}/owner/customers`, { waitUntil: "networkidle0" });
  await shot(page, "o2-customers");
  const customerHref = await page.evaluate(() => {
    const a = [...document.querySelectorAll("a")].find((x) => (x.getAttribute("href") || "").includes("/owner/customers/c"));
    return a?.getAttribute("href") ?? null;
  });
  if (customerHref) {
    await page.goto(`${BASE}${customerHref}`, { waitUntil: "networkidle0" });
    await shot(page, "o3-customer");
    await page.goto(`${BASE}${customerHref}/pay`, { waitUntil: "networkidle0" });
    await shot(page, "o4-payment");
  }
  await page.goto(`${BASE}/owner/subscription`, { waitUntil: "networkidle0" });
  await shot(page, "o5-subscription");
  await page.goto(`${BASE}/owner/card`, { waitUntil: "networkidle0" });
  await shot(page, "o6-card");

  // ---------- super admin ----------
  await page.deleteCookie(...(await page.cookies()));
  await login(page, ADMIN.phone);
  await shot(page, "a1-platform");
  await page.goto(`${BASE}/admin/salons`, { waitUntil: "networkidle0" });
  await shot(page, "a2-salons");
  await page.goto(`${BASE}/admin/invoices`, { waitUntil: "networkidle0" });
  await shot(page, "a3-invoices");
  await page.goto(`${BASE}/admin/commissions`, { waitUntil: "networkidle0" });
  await shot(page, "a4-commissions");
  await page.goto(`${BASE}/admin/revenue`, { waitUntil: "networkidle0" });
  await shot(page, "a5-revenue");
  await page.goto(`${BASE}/admin/users`, { waitUntil: "networkidle0" });
  await shot(page, "a6-users");
} finally {
  await browser.close();
}
