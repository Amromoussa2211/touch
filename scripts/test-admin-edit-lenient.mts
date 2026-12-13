/** Editing a seeded salon that has no english name must save on the arabic name alone. */
import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const salon = await db.salon.findFirst({ where: { nameEn: null }, select: { id: true, name: true, phone: true } });
if (!salon) throw new Error("no salon without an english name");
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu", "--lang=ar-EG"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const page = await browser.newPage();
async function login(phone: string) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate(() => { const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null; if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
  await page.type('input[name="phone"]', phone, { delay: 15 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 30000 });
  const code = await page.evaluate(() => { const m = document.body.innerText.match(/(\d{6})/); return m ? m[1] : ""; });
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code, { delay: 30 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2200);
}
await login("01000000001");
await page.goto(`${BASE}/admin/salons/${salon.id}`, { waitUntil: "networkidle2" });
await sleep(4200);
await page.screenshot({ path: "/downloads/admin-edit-1-form.png", fullPage: false });

const NEW = `${salon.name.split(" ").slice(0, 2).join(" ")} ${Date.now().toString().slice(-3)}`;
await page.evaluate(() => { const i = document.querySelector('input[name="name"]') as HTMLInputElement; i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); });
await page.type('input[name="name"]', NEW, { delay: 10 });
await page.evaluate(() => { const b = Array.from(document.querySelectorAll("button")).find((x) => x.textContent?.includes("حفظ التعديلات")) as HTMLElement; b?.scrollIntoView({ block: "center" }); b?.click(); });
await sleep(3500);
const after = await db.salon.findUnique({ where: { id: salon.id }, select: { name: true, nameEn: true, phone: true } });
const errors = await page.evaluate(() => Array.from(document.querySelectorAll("form span")).map((s) => s.textContent ?? "").filter((t) => t.includes("مطلوب")).slice(0, 4));
await page.screenshot({ path: "/downloads/admin-edit-2-saved.png", fullPage: false });
console.log(JSON.stringify({ salon: salon.name, hadNameEn: false, newName: NEW, saved: after?.name, savedOk: after?.name === NEW, nameStillNull: after?.nameEn === null, blockingErrors: errors }, null, 2));
await browser.close();
await db.$disconnect();
