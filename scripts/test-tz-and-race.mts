/**
 * A) timezone: a Cairo phone books a Riyadh salon; both sides see Riyadh time.
 * B) race: two customers hit the same stylist + same slot at the same moment.
 *
 *   npx tsx scripts/test-tz-and-race.mts
 */
import puppeteer, { type Browser, type Page } from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
import { clock } from "../src/lib/format";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const db = new PrismaClient();

async function launch(tz: string): Promise<{ browser: Browser; page: Page }> {
  const browser = await puppeteer.launch({
    executablePath: "/usr/bin/google-chrome",
    headless: "new",
    args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
    defaultViewport: { width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  });
  const page = await browser.newPage();
  const cdp = await page.createCDPSession();
  await cdp.send("Emulation.setTimezoneOverride", { timezoneId: tz });
  return { browser, page };
}

async function login(page: Page, phone: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => {
    const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
    if (i) {
      i.value = "";
      i.dispatchEvent(new Event("input", { bubbles: true }));
    }
  });
  await page.type('input[name="phone"]', phone, { delay: 35 });
  await sleep(350);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 25000 });
    const demoCode = await page.evaluate(() => {
    const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
    return m ? m[1] : "";
  });
await page.focus('input[maxlength="1"]');
  await page.keyboard.type(demoCode, { delay: 110 });
  await sleep(350);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2200);
}

const pickStylist = (page: Page, name: string) =>
  page.evaluate((n) => {
    const h = [...document.querySelectorAll("h3")].find((e) => (e.textContent || "").trim() === "اختاري الكوافيرة");
    if (!h) return "no-picker";
    const btns = [...h.parentElement!.nextElementSibling!.querySelectorAll("button")] as HTMLElement[];
    const target = n ? (btns.find((b) => (b.textContent || "").includes(n)) as HTMLElement | undefined) : btns[0];
    if (!target) return "no-stylist";
    target.click();
    return (target.textContent || "").trim();
  }, name);

const pickFirstSlot = (page: Page) =>
  page.evaluate(() => {
    const h = [...document.querySelectorAll("h3")].find((e) => (e.textContent || "").trim() === "اختاري الميعاد")!;
    const btn = h.parentElement!.nextElementSibling!.querySelector("button") as HTMLElement | null;
    if (!btn) return null;
    const label = (btn.textContent || "").trim();
    btn.click();
    return label;
  });

const submit = (page: Page) =>
  page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());

// ---------------- A) Cairo phone, Riyadh salon ----------------
const { browser: bA, page: pageA } = await launch("Africa/Cairo");
await login(pageA, "01000000003");
await pageA.goto(`${BASE}/salon/lamsa-riyadh/book`, { waitUntil: "networkidle0" });
await sleep(900);
const tzNote = await pageA.evaluate(() => document.body.innerText.includes("بتوقيت الرياض"));
await pageA.evaluate(() => {
  const h = [...document.querySelectorAll("h3")].find((e) => (e.textContent || "").trim() === "اختاري الميعاد");
  h?.scrollIntoView({ block: "center" });
});
await sleep(500);
await pageA.screenshot({ path: "/downloads/tz-slots.png" });
const slotLabel = await pickFirstSlot(pageA);
await sleep(400);
const staffHidden = await pageA.evaluate(
  () => (document.querySelector('input[name="staffId"]') as HTMLInputElement | null)?.value ?? "",
);
console.log("A) tz label:", tzNote, "| slot:", slotLabel, "| staffId:", staffHidden);
await submit(pageA);
await sleep(3000);
const confirmUrl = pageA.url();
const confirmText = await pageA.evaluate(() => document.body.innerText);
await pageA.screenshot({ path: "/downloads/tz-confirm.png" });

const booking = await db.booking.findFirst({
  where: { salon: { slug: "lamsa-riyadh" } },
  orderBy: { createdAt: "desc" },
  include: { salon: true, staff: true, customer: true },
});
const inRiyadh = booking ? clock(booking.startsAt, "Asia/Riyadh").replace(/[\u2066\u2069]/g, "") : "?";
const inCairo = booking ? clock(booking.startsAt, "Africa/Cairo").replace(/[\u2066\u2069]/g, "") : "?";
console.log(
  "A) booking:",
  JSON.stringify({
    salon: booking?.salon.name,
    timezone: booking?.salon.timezone,
    startsAtUTC: booking?.startsAt,
    staff: booking?.staff?.name,
    riyadh: inRiyadh,
    cairo: inCairo,
  }),
);
console.log("A) confirm url:", confirmUrl, "| label:", confirmText.includes("بتوقيت الرياض"));
console.log("A) whatsapp:", JSON.stringify(booking?.whatsappText));

// the salon's own dashboard
await pageA.evaluate(
  () => document.cookie.split(";").forEach((c) => (document.cookie = c.split("=")[0].trim() + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/")),
);
await login(pageA, "01077100000");
await pageA.goto(`${BASE}/owner`, { waitUntil: "networkidle0" });
await sleep(1200);
const ownerText = await pageA.evaluate(() => document.body.innerText);
await pageA.screenshot({ path: "/downloads/tz-owner.png" });
console.log("A) owner dashboard shows", inRiyadh, ":", ownerText.includes(inRiyadh));
await bA.close();

// ---------------- B) race ----------------
const { browser: bB, page: pageB } = await launch("Africa/Cairo");
const { browser: bC, page: pageC } = await launch("Africa/Cairo");
await login(pageB, "01000000003");
await login(pageC, "01012345671");
await Promise.all([
  pageB.goto(`${BASE}/salon/layla-beauty/book`, { waitUntil: "networkidle0" }),
  pageC.goto(`${BASE}/salon/layla-beauty/book`, { waitUntil: "networkidle0" }),
]);
await sleep(900);
const pickedB = await pickStylist(pageB, "سارة فتحي");
const pickedC = await pickStylist(pageC, "سارة فتحي");
await sleep(300);
const slotB = await pickFirstSlot(pageB);
const slotC = await pickFirstSlot(pageC);
await sleep(400);
const hiddenB = await pageB.evaluate(
  () => (document.querySelector('input[name="staffId"]') as HTMLInputElement | null)?.value ?? "",
);
console.log("B) picked:", pickedB, "/", pickedC, "| slots:", slotB, "/", slotC, "| staffId:", hiddenB);

await Promise.all([submit(pageB), submit(pageC)]);
await sleep(4000);
const urlB = pageB.url();
const urlC = pageC.url();
const textB = await pageB.evaluate(() => document.body.innerText);
const textC = await pageC.evaluate(() => document.body.innerText);
await pageC.screenshot({ path: "/downloads/race-second-attempt.png" });

const rows = await db.booking.findMany({
  where: { staffId: hiddenB, status: { in: ["PENDING", "CONFIRMED"] } },
  orderBy: { createdAt: "asc" },
  include: { customer: true },
});
console.log("B) first  ->", urlB, "| success:", textB.includes("بعتناه على واتساب"));
console.log("B) second ->", urlC, "| slot error:", textC.includes("الميعاد ده اتحجز قبلك"));
console.log("B) rows on that stylist:", rows.length, JSON.stringify(rows.map((r) => ({ c: r.customer.name, at: r.startsAt }))));

await bB.close();
await bC.close();
await db.$disconnect();
