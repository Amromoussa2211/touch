/**
 * Proof that the stylist picked on the booking screen reaches the database:
 * picks سارة فتحي, picks a free slot, submits, then reads the booking row back.
 *
 *   npx tsx scripts/test-team-booking.mts
 */
import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const db = new PrismaClient();

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();

await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await page.evaluate(() => {
  const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
  if (i) {
    i.value = "";
    i.dispatchEvent(new Event("input", { bubbles: true }));
  }
});
await page.type('input[name="phone"]', "01000000003", { delay: 40 });
await sleep(300);
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 20000 });
await page.focus('input[maxlength="1"]');
await page.keyboard.type("1111", { delay: 120 });
await sleep(300);
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(2000);

await page.goto(`${BASE}/salon/layla-beauty/book`, { waitUntil: "networkidle0" });
await sleep(800);

const picked = await page.evaluate(() => {
  const h = [...document.querySelectorAll("h3")].find((e) => (e.textContent || "").trim() === "اختاري الكوافيرة")!;
  const btns = [...h.parentElement!.nextElementSibling!.querySelectorAll("button")] as HTMLElement[];
  const target = btns.find((b) => (b.textContent || "").includes("سارة فتحي"))!;
  target.click();
  return (target.textContent || "").trim();
});

const slot = await page.evaluate(() => {
  const h = [...document.querySelectorAll("h3")].find((e) => (e.textContent || "").trim() === "اختاري الميعاد")!;
  const btn = h.parentElement!.nextElementSibling!.querySelector("button") as HTMLElement;
  const label = (btn.textContent || "").trim();
  btn.click();
  return label;
});
await sleep(500);
const staffHidden = await page.evaluate(
  () => (document.querySelector('input[name="staffId"]') as HTMLInputElement | null)?.value ?? "",
);
console.log("picked card:", picked, "| slot:", slot, "| hidden staffId:", staffHidden);

await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(3000);
const url = page.url();
const body = await page.evaluate(() => document.body.innerText);

await browser.close();

const booking = await db.booking.findFirst({
  where: { customer: { phone: "01000000003" } },
  orderBy: { createdAt: "desc" },
  include: { staff: true, salon: true, service: true },
});
console.log("url after submit:", url);
console.log("page shows confirmation:", body.includes("بعتناه على واتساب"));
console.log(
  "booking:",
  JSON.stringify({
    id: booking?.id,
    salon: booking?.salon.name,
    staff: booking?.staff?.name,
    staffId: booking?.staffId,
    startsAt: booking?.startsAt,
  }),
);
console.log("whatsapp text:", JSON.stringify(booking?.whatsappText));
await db.$disconnect();
