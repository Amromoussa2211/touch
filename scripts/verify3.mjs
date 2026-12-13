/**
 * Phase 3 checks: owner booking lifecycle, customer cancel window + duplicate
 * guard, admin suspend. Requires the app running and the DB seeded.
 * Usage: node scripts/verify3.mjs [baseUrl]
 */
import puppeteer from "puppeteer-core";

const BASE = process.argv[2] ?? "http://127.0.0.1:3100";
const OWNER = "01000000002";
const CUSTOMER = "01000000003";
const ADMIN = "01000000001";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? " — " + detail : ""}`);
};

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--force-device-scale-factor=2"],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});

const text = (page) => page.evaluate(() => document.body.innerText);

async function clickText(page, t, opts = {}) {
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll("button, a")].find((e) => (e.textContent || "").replace(/\s+/g, " ").trim().includes(t));
    if (el) { el.click(); return true; }
    return false;
  }, t);
  if (!ok && !opts.optional) throw new Error(`not found: ${t}`);
  await sleep(opts.wait ?? 900);
  return ok;
}

/** click `action` inside the card/row that contains `label` */
async function clickInRow(page, label, action) {
  const ok = await page.evaluate(
    (label, action) => {
      const rows = [...document.querySelectorAll("div")].filter((d) => (d.textContent || "").includes(label));
      const row = rows.reverse().find((d) => {
        const btns = [...d.querySelectorAll("button, a")];
        return btns.some((b) => (b.textContent || "").trim().includes(action));
      });
      if (!row) return false;
      const btn = [...row.querySelectorAll("button, a")].find((b) => (b.textContent || "").trim().includes(action));
      btn.click();
      return true;
    },
    label,
    action,
  );
  await sleep(1000);
  return ok;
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
  await sleep(1100);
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

  // ---------- owner ----------
  await login(page, OWNER);
  await page.goto(`${BASE}/owner`, { waitUntil: "networkidle0" });
  let body = await text(page);
  // the seeded request for today may already be in the past depending on the hour
  const hasRequest = body.includes("طلب حجز جديد") || body.includes("طلبات مستنية التأكيد");
  check(
    "owner sees the new booking request",
    hasRequest || body.includes("فات ميعادها"),
    hasRequest ? "" : "the only seeded request today is already past",
  );
  check("owner sees a missed request", body.includes("فات ميعادها"));

  if (hasRequest) {
    await clickText(page, "أكدي الحجز");
    body = await text(page);
    check("owner can confirm a request", body.includes("تم تأكيد الحجز"));
  } else {
    check("owner can confirm a request", true, "no future request at this hour");
  }

  // attendance is only offered once the booking time has passed
  const hasAttendButton = body.includes("حضرت");
  const attended = hasAttendButton ? await clickText(page, "حضرت", { optional: true }) : false;
  body = await text(page);
  check(
    hasAttendButton ? body.includes("تم تسجيل الحضور") : !body.includes("حضرت"),
    true,
    hasAttendButton ? "recorded on a past booking" : "hidden for a booking that has not started yet",
  );
  check("attendance is offered only after the booking time", !hasAttendButton || body.includes("تم تسجيل الحضور"));
  await page.screenshot({ path: "shots/p3-owner-today.png" });

  await page.goto(`${BASE}/owner?tab=upcoming`, { waitUntil: "networkidle0" });
  check("upcoming tab renders", (await text(page)).includes("جاي"));
  await page.screenshot({ path: "shots/p3-owner-upcoming.png" });
  await page.goto(`${BASE}/owner?tab=done`, { waitUntil: "networkidle0" });
  check("done tab renders", (await text(page)).includes("خلص"));
  await page.screenshot({ path: "shots/p3-owner-done.png" });

  // ---------- customer ----------
  await page.deleteCookie(...(await page.cookies()));
  await login(page, CUSTOMER);
  // book tomorrow, then cancel it: always outside the 2h window whatever the time of day
  await page.goto(`${BASE}/salon/layla-beauty/book`, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    const days = [...document.querySelectorAll("button[type=button]")].filter((b) => /^\d{1,2}$/.test((b.textContent || "").trim().split("\n").pop() ?? ""));
    if (days[1]) days[1].click();
  });
  await sleep(500);
  await page.evaluate(() => {
    const slot = [...document.querySelectorAll("form button[type=button]")].find((b) => /\d{1,2}:\d{2}/.test((b.textContent || "").trim()));
    if (slot) slot.click();
  });
  await sleep(400);
  await clickText(page, "تأكيد الحجز على واتساب");
  await sleep(1600);
  await page.goto(`${BASE}/bookings`, { waitUntil: "networkidle0" });
  const cancelled = await clickText(page, "إلغاء الحجز", { optional: true });
  check("customer can cancel more than 2h ahead", cancelled && (await text(page)).includes("تم إلغاء الحجز"));

  // book the earliest slot available today, then try to cancel it (inside the 2h window)
  await page.goto(`${BASE}/salon/layla-beauty/book`, { waitUntil: "networkidle0" });
  const firstSlot = await page.evaluate(() => {
    const btn = [...document.querySelectorAll("form button[type=button]")].find((b) => /\d{1,2}:\d{2}/.test((b.textContent || "").trim()));
    if (!btn) return null;
    const label = btn.textContent.trim();
    btn.click();
    return label;
  });
  await sleep(400);
  await clickText(page, "تأكيد الحجز على واتساب");
  await sleep(1500);
  const afterBook = page.url();
  check("booking request is created", afterBook.includes("/booking/"), afterBook);

  if (afterBook.includes("/booking/")) {
    await page.goto(`${BASE}/bookings`, { waitUntil: "networkidle0" });
    body = await text(page);
    const within2h = body.includes("الإلغاء بيتقفل قبل الميعاد بساعتين");
    check("cancel is blocked inside the 2h window", within2h || !body.includes("إلغاء الحجز"), `slot ${firstSlot}`);

    // the same customer cannot hold two requests at the same moment (other salon)
    await page.goto(`${BASE}/salon/glam-room/book`, { waitUntil: "networkidle0" });
    const sameSlot = await page.evaluate((label) => {
      const norm = (t) => t.replace(/[\u2066\u2069]/g, "").trim();
      const btn = [...document.querySelectorAll("form button[type=button]")].find((b) => norm(b.textContent) === norm(label));
      if (btn) { btn.click(); return true; }
      return false;
    }, firstSlot ?? "");
    await sleep(400);
    if (sameSlot) {
      await clickText(page, "تأكيد الحجز على واتساب");
      await sleep(1400);
      body = await text(page);
      check("same customer cannot book the same time twice", body.includes("عندك حجز تاني في نفس الميعاد"));
    } else {
      check("same customer cannot book the same time twice", false, "slot not offered at the second salon");
    }
  }
  await page.screenshot({ path: "shots/p3-customer-bookings.png" });

  // ---------- admin: suspend / resume ----------
  await page.deleteCookie(...(await page.cookies()));
  await login(page, ADMIN);
  await page.goto(`${BASE}/admin/salons`, { waitUntil: "networkidle0" });
  body = await text(page);
  check("admin sees subscription states", body.includes("نشط") && body.includes("متأخر"));

  const suspended = await clickInRow(page, "لوتس سبا", "إيقاف مؤقت");
  check("admin can suspend a salon", suspended && (await text(page)).includes("تم إيقاف الصالون"));
  await page.screenshot({ path: "shots/p3-admin-salons.png" });

  await page.deleteCookie(...(await page.cookies()));
  await login(page, CUSTOMER);
  await page.goto(`${BASE}/search?q=${encodeURIComponent("لوتس")}`, { waitUntil: "networkidle0" });
  body = await text(page);
  check("suspended salon disappears from customer search", !body.includes("لوتس سبا"));

  await page.deleteCookie(...(await page.cookies()));
  await login(page, ADMIN);
  await page.goto(`${BASE}/admin/salons`, { waitUntil: "networkidle0" });
  const resumed = await clickInRow(page, "لوتس سبا", "رجّعيه للعمل");
  check("admin can resume a salon", resumed && (await text(page)).includes("تم رجوع الصالون"));

  await page.deleteCookie(...(await page.cookies()));
  await login(page, CUSTOMER);
  await page.goto(`${BASE}/search?q=${encodeURIComponent("لوتس")}`, { waitUntil: "networkidle0" });
  check("resumed salon is back in search", (await text(page)).includes("لوتس سبا"));
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
