/**
 * End-to-end checks that matter for the release gates.
 * Usage: node scripts/verify.mjs [baseUrl]
 * Requires the app running (npm run build && npm start) and the DB seeded.
 */
import puppeteer from "puppeteer-core";

const BASE = process.argv[2] ?? "http://127.0.0.1:3100";
const OWNER = "01000000002";
const CUSTOMER = "01000000003";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`);
};

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--force-device-scale-factor=2"],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});

async function clickText(page, text) {
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll("button, a")].find((e) => (e.textContent || "").replace(/\s+/g, " ").includes(t));
    if (el) { el.click(); return true; }
    return false;
  }, text);
  if (!ok) throw new Error(`not found: ${text}`);
  await sleep(800);
}

async function login(page, phone) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]'); if (i) i.value = ""; });
  await page.type('input[name="phone"]', phone);
  await clickText(page, "ابعتي الكود");
  await page.waitForSelector('input[maxlength="1"]', { timeout: 10000 });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type("1111");
  await sleep(250);
  await clickText(page, "تأكيد");
  await sleep(1200);
}

try {
  const page = await browser.newPage();
  // the brand splash blocks taps for a moment; tests skip it
  await page.evaluateOnNewDocument(() => {
    try {
      sessionStorage.setItem("touch_splash_seen", "1");
    } catch {}
  });
  page.on("pageerror", (e) => console.log("PAGE ERROR:", e.message));

  // ---- gate 5: server-side role separation (not just hidden UI) ----
  await login(page, CUSTOMER);
  await page.goto(`${BASE}/owner`, { waitUntil: "networkidle0" });
  check("customer cannot open /owner", new URL(page.url()).pathname === "/", `landed on ${new URL(page.url()).pathname}`);
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle0" });
  check("customer cannot open /admin", new URL(page.url()).pathname === "/", `landed on ${new URL(page.url()).pathname}`);
  await page.goto(`${BASE}/admin/invoices`, { waitUntil: "networkidle0" });
  check("customer cannot open /admin/invoices", new URL(page.url()).pathname === "/", `landed on ${new URL(page.url()).pathname}`);

  // ---- phase 2: owner edits a service, customer sees it ----
  await page.deleteCookie(...(await page.cookies()));
  await login(page, OWNER);
  await page.goto(`${BASE}/owner/card`, { waitUntil: "networkidle0" });
  const stamp = String(Date.now()).slice(-5);
  const newName = `خدمة تجربة ${stamp}`;
  await clickText(page, "إضافة خدمة");
  await page.evaluate((name) => {
    const form = [...document.querySelectorAll("form")].find((f) => f.querySelector('input[name="name"]') && f.textContent.includes("إضافة الخدمة"));
    form.querySelector('input[name="name"]').value = name;
    form.querySelector('input[name="durationMin"]').value = "40";
    form.querySelector('input[name="price"]').value = "120";
  }, newName);
  await clickText(page, "إضافة الخدمة");
  await sleep(1500);
  const ownerHasIt = await page.evaluate((n) => document.body.innerText.includes(n), newName);
  check("owner can add a service", ownerHasIt);
  const savedBanner = await page.evaluate(() => document.body.innerText.includes("تم الحفظ"));
  check("save is confirmed in the UI", savedBanner);
  await page.screenshot({ path: "shots/o7-service-editing.png" });

  // price floor follows the cheapest active service
  const salon = await page.evaluate(async (base) => {
    const r = await fetch(`${base}/owner/card`);
    return r.status;
  }, BASE);
  check("owner card still renders after edit", salon === 200, `status ${salon}`);

  await page.deleteCookie(...(await page.cookies()));
  await login(page, CUSTOMER);
  await page.goto(`${BASE}/salon/layla-beauty`, { waitUntil: "networkidle0" });
  const customerSees = await page.evaluate((n) => document.body.innerText.includes(n), newName);
  check("customer sees the new service on the salon card", customerSees);
  await page.screenshot({ path: "shots/o8-customer-after-edit.png" });
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
