/**
 * Phase 4 checks: individual stylists (كوافيرات أفراد) end to end.
 * Applicant -> pending -> admin approves -> shows in search -> home-service booking
 * with the customer's address -> owner records a card payment -> commission line.
 * Also the reject path with a reason the stylist can read.
 * Requires the app running and the DB seeded.
 * Usage: node scripts/verify4.mjs [baseUrl]
 */
import puppeteer from "puppeteer-core";

const BASE = process.argv[2] ?? "http://127.0.0.1:3100";
const ADMIN = "01000000001";
const CUSTOMER = "01000000003";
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
const has = async (page, s) => (await text(page)).includes(s);

async function clickText(page, t, opts = {}) {
  const ok = await page.evaluate((t) => {
    const el = [...document.querySelectorAll("button, a")].find((e) => (e.textContent || "").replace(/\s+/g, " ").trim().includes(t));
    if (el) {
      el.click();
      return true;
    }
    return false;
  }, t);
  if (!ok && !opts.optional) throw new Error(`not found: ${t}`);
  await sleep(opts.wait ?? 1200);
  return ok;
}

async function clickInRow(page, label, action) {
  const ok = await page.evaluate(
    (label, action) => {
      const rows = [...document.querySelectorAll("div")].filter((d) => (d.textContent || "").includes(label));
      const row = rows.reverse().find((d) => [...d.querySelectorAll("button, a")].some((b) => (b.textContent || "").trim().includes(action)));
      if (!row) return false;
      [...row.querySelectorAll("button, a")].find((b) => (b.textContent || "").trim().includes(action)).click();
      return true;
    },
    label,
    action,
  );
  await sleep(1400);
  return ok;
}

async function typeInto(page, selector, value) {
  await page.evaluate((s) => {
    const el = document.querySelector(s);
    if (el) el.value = "";
  }, selector);
  await page.type(selector, value);
}

async function login(page, phone) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await typeInto(page, 'input[name="phone"]', phone);
  await clickText(page, "ابعتي الكود");
  await page.waitForSelector('input[maxlength="1"]', { timeout: 10000 });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type("1111");
  await sleep(250);
  await clickText(page, "تأكيد");
  await sleep(1200);
}

async function signup(page, phone, name) {
  await login(page, phone);
  if (!page.url().includes("/login/name")) return false;
  await typeInto(page, 'input[name="name"]', name);
  await clickText(page, "كمّلي", { optional: true, wait: 1800 });
  return true;
}

/** the slot chips render Arabic-Indic digits wrapped in bidi marks, so match on the colon */
async function pickSlot(page) {
  const picked = await page.evaluate(() => {
    const clean = (t) => (t || "").replace(/[\u2066\u2069]/g, "").trim();
    const btn = [...document.querySelectorAll("button")].find((b) => /^\d{1,2}:\d{2}\s*(ص|م)/.test(clean(b.textContent)));
    if (btn) {
      btn.click();
      return clean(btn.textContent);
    }
    return null;
  });
  await sleep(400);
  return picked;
}

async function clearSession(page) {
  const cookies = await page.cookies();
  for (const c of cookies) await page.deleteCookie(c);
}

async function applyAsStylist(page, { name, phone, bio, service, price, min, specialty }) {
  await page.goto(`${BASE}/join/stylist`, { waitUntil: "networkidle0" });
  await typeInto(page, 'input[name="name"]', name);
  await typeInto(page, 'input[name="district"]', "المعادي");
  await typeInto(page, 'input[name="whatsapp"]', phone);
  await typeInto(page, 'textarea[name="bio"]', bio);
  await clickText(page, specialty, { wait: 400 });
  const fileInput = await page.$('input[type="file"]');
  await fileInput.uploadFile("public/photos/team1.jpg");
  await sleep(2500);
  await page.type('input[placeholder="مثال: مكياج عروس"]', service);
  await page.type('input[placeholder="350"]', String(price));
  await page.type('input[placeholder="60"]', String(min));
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

  // ---------- 1. a woman applies ----------
  const A = { phone: "01099990001", name: "سلمى فؤاد", service: "مكياج عروس", price: 600, min: 90 };
  await signup(page, A.phone, A.name);
  await applyAsStylist(page, { ...A, bio: "خبرة ٨ سنين في مكياج العرايس والمناسبات، بجيب الشنطة كاملة معايا وأشتغل في بيتك.", specialty: "مكياج" });
  await page.screenshot({ path: "shots/p4-join-form.png" });
  await clickText(page, "إرسال الطلب للمراجعة", { wait: 2600 });

  const statusUrl = page.url();
  check("تسجيل كوافيرة يوصل لصفحة الحالة", statusUrl.includes("/join/stylist/status"), statusUrl);
  check("الطلب بيظهر «قيد المراجعة»", await has(page, "قيد المراجعة"));
  await page.screenshot({ path: "shots/p4-status-pending.png" });

  // ---------- 2. she is not in search while pending ----------
  await clearSession(page);
  await login(page, CUSTOMER);
  await page.goto(`${BASE}/search?who=individual`, { waitUntil: "networkidle0" });
  check("كوافيرة قيد المراجعة مش ظاهرة في البحث", !(await has(page, A.name)));

  // ---------- 3. admin approves ----------
  await clearSession(page);
  await login(page, ADMIN);
  await page.goto(`${BASE}/admin/requests`, { waitUntil: "networkidle0" });
  check("طلب الكوافيرة وصل للوحة المنصة", await has(page, A.name));
  await page.screenshot({ path: "shots/p4-admin-requests.png" });
  const approved = await clickInRow(page, A.name, "اعتماد الصفحة");
  check("زرار الاعتماد اشتغل", approved);
  check("رسالة الاعتماد ظهرت", await has(page, "بقت ظاهرة في البحث"));

  // ---------- 4. she shows in the individual tab ----------
  await clearSession(page);
  await login(page, CUSTOMER);
  await page.goto(`${BASE}/search?who=individual`, { waitUntil: "networkidle0" });
  check("الكوافيرة بقت ظاهرة في «كوافيرات أفراد»", await has(page, A.name));
  check("البطاقة بتقول «بتيجي لك البيت»", await has(page, "بتيجي لك البيت"));
  await page.screenshot({ path: "shots/p4-search-individual.png" });

  const href = await page.evaluate((name) => {
    const a = [...document.querySelectorAll("a")].find((x) => (x.textContent || "").includes(name));
    return a ? a.getAttribute("href") : null;
  }, A.name);
  check("لينك صفحة الكوافيرة موجود", !!href, href ?? "");

  await page.goto(`${BASE}${href}`, { waitUntil: "networkidle0" });
  check("صفحتها فيها النبذة", await has(page, "خبرة ٨ سنين"));
  check("صفحتها فيها التخصص", await has(page, "مكياج"));
  check("صفحتها فيها مكان الخدمة", await has(page, "بتيجي لك البيت"));
  await page.screenshot({ path: "shots/p4-stylist-profile.png" });

  // ---------- 5. booking a home service needs the address ----------
  // a fresh customer books, so a seeded booking at the same hour cannot trip the duplicate guard
  await clearSession(page);
  await signup(page, "01099990003", "منى سمير");
  await page.goto(`${BASE}${href}/book`, { waitUntil: "networkidle0" });
  await pickSlot(page);
  await sleep(600);
  await page.screenshot({ path: "shots/p4-booking-form.png" });
  await clickText(page, "تأكيد الحجز", { wait: 2200 });
  check("الحجز من غير عنوان بيترفض", await has(page, "اكتبي عنوانك بالتفصيل"));

  await page.goto(`${BASE}${href}/book`, { waitUntil: "networkidle0" });
  await pickSlot(page);
  await sleep(500);
  await typeInto(page, 'input[name="address"]', "٢٢ شارع ٩، المعادي، الدور التالت، شقة ٧");
  await typeInto(page, 'input[name="addressNote"]', "جنب صيدلية العزبي");
  await clickText(page, "تأكيد الحجز", { wait: 2600 });

  check("الحجز اتسجل والعنوان ظاهر عليه", await has(page, "٢٢ شارع ٩"));
  check("الحجز بيقول الكوافيرة بتيجي عندك", await has(page, "الكوافيرة بتيجي عندك"));
  await page.screenshot({ path: "shots/p4-booking-address.png" });

  // ---------- 6. the stylist sees it on her dashboard and records a card payment ----------
  await clearSession(page);
  await login(page, A.phone);
  await page.goto(`${BASE}/owner`, { waitUntil: "networkidle0" });
  check("لوحة الكوافيرة فتحت بعد الاعتماد", page.url().includes("/owner"));
  let ownerShowsAddress = await has(page, "٢٢ شارع ٩");
  if (!ownerShowsAddress) {
    await page.goto(`${BASE}/owner?tab=upcoming`, { waitUntil: "networkidle0" });
    ownerShowsAddress = await has(page, "٢٢ شارع ٩");
  }
  check("عنوان العميلة ظاهر في لوحة الكوافيرة", ownerShowsAddress);
  await page.screenshot({ path: "shots/p4-owner-home-booking.png" });

  await page.goto(`${BASE}/owner/subscription`, { waitUntil: "networkidle0" });
  check("الكوافيرة من غير اشتراك شهري", await has(page, "من غير اشتراك"));
  await page.screenshot({ path: "shots/p4-owner-no-subscription.png" });

  await page.goto(`${BASE}/owner/customers`, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    const a = document.querySelector('a[href^="/owner/customers/"]');
    if (a) a.click();
  });
  await sleep(1600);
  await clickText(page, "تسجيل الدفع", { optional: true, wait: 1600 });
  await clickText(page, "كارت", { optional: true, wait: 700 });
  await clickText(page, "تم استلام", { optional: true, wait: 2600 });
  check("تسجيل دفع كارت اشتغل", await has(page, "تم تسجيل الدفع"));

  // ---------- 7. card commission is its own line; cash is not ----------
  await clearSession(page);
  await login(page, ADMIN);
  await page.goto(`${BASE}/admin/commissions`, { waitUntil: "networkidle0" });
  check("عمولة الكارت ظاهرة في دفتر المنصة", await has(page, "سلمى فؤاد"));
  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle0" });
  check("لوحة المنصة بتفصل اشتراكات وعمولات كارت", await has(page, "عمولة المنصة (كارت)"));
  check("لوحة المنصة بتفصل محصّل كارت وكاش", await has(page, "إجمالي المحصّل من العميلات"));
  await page.screenshot({ path: "shots/p4-admin-money.png" });

  // ---------- 8. reject path with a reason ----------
  const B = { phone: "01099990002", name: "هبة سمير", service: "استشوار", price: 200, min: 45 };
  await clearSession(page);
  await signup(page, B.phone, B.name);
  await applyAsStylist(page, { ...B, bio: "بشتغل استشوار وتسريحات في بيت العميلة، وخبرتي ٤ سنين.", specialty: "شعر" });
  await clickText(page, "إرسال الطلب للمراجعة", { wait: 2600 });
  check("الطلب التاني اتسجل", (await has(page, "قيد المراجعة")));

  await clearSession(page);
  await login(page, ADMIN);
  await page.goto(`${BASE}/admin/requests`, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    const input = document.querySelector('input[name="reason"]');
    if (input) {
      input.value = "الصور مش واضحة ومحتاجين صور أعمال حديثة";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  const rejected = await clickInRow(page, B.name, "رفض");
  check("زرار الرفض اشتغل", rejected);
  check("رسالة الرفض ظهرت", await has(page, "تم رفض الطلب"));

  await clearSession(page);
  await login(page, B.phone);
  await page.goto(`${BASE}/join/stylist/status`, { waitUntil: "networkidle0" });
  check("الكوافيرة بتشوف سبب الرفض", await has(page, "الصور مش واضحة"));
  check("بتقدر تعدّل وتبعت تاني", await has(page, "عدّلي بياناتك"));
  await page.screenshot({ path: "shots/p4-status-rejected.png" });

  await browser.close();
} catch (e) {
  console.log("ERROR:", e.message);
  await browser.close();
  process.exit(1);
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
