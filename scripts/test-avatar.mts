import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"], defaultViewport: { width: 390, height: 844 } });
const page = await b.newPage();
const customer = await db.user.findFirst({ where: { role: "CUSTOMER", salon: null }, orderBy: { createdAt: "desc" }, select: { phone: true, id: true } });
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await sleep(4500);
await page.evaluate((v: string) => { const i = document.querySelector('input[name="phone"]') as HTMLInputElement; const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!; s.call(i, v); i.dispatchEvent(new Event("input", { bubbles: true })); }, customer!.phone);
await sleep(300);
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 30000 });
const code = await page.evaluate(() => document.body.innerText.match(/(\d{6})/)?.[1] ?? "");
await page.focus('input[maxlength="1"]');
await page.keyboard.type(code, { delay: 15 });
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(3000);
await page.goto(`${BASE}/join/stylist`, { waitUntil: "networkidle2" });
await sleep(4500);

// fill the fields
await page.type('input[name="name"]', "سلمى تجربة");
await page.type('input[name="district"]', "المعادي");
await page.type('input[name="whatsapp"]', "01099998888");
await page.type('textarea[name="bio"]', "كوافيرة مكياج وسواريه بخبرة سبع سنين وبشتغل في المعادي ومدينة نصر.");
// specialty
await page.evaluate(() => { const btns = Array.from(document.querySelectorAll("button")); btns.find((x) => x.textContent?.trim() === "مكياج")?.click(); });
// avatar: first hidden file input inside the photo card
const avatarInput = await page.$('input[type="file"]:not([multiple])');
await avatarInput!.uploadFile("/home/sandbox/touch/public/photos/work/lashes-06.jpg");
await sleep(3500);
const avatarShown = await page.evaluate(() => !!document.querySelector('input[name="avatar"]') && (document.querySelector('input[name="avatar"]') as HTMLInputElement).value.startsWith("/uploads/"));
// work photos: the multiple input
const workInput = await page.$('input[type="file"][multiple]');
await workInput!.uploadFile("/home/sandbox/touch/public/photos/work/look-01.jpg");
await sleep(3500);
// one service row
await page.evaluate(() => {
  const inputs = Array.from(document.querySelectorAll("input"));
  const name = inputs.find((i) => i.placeholder === "مثال: مكياج عروس") as HTMLInputElement | undefined;
  if (name) { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!; s.call(name, "مكياج سواريه"); name.dispatchEvent(new Event("input", { bubbles: true })); }
});
await sleep(400);
const nums = await page.$$('input[inputmode="numeric"]');
if (nums[0]) { await nums[0].click(); await nums[0].type("450"); }
if (nums[1]) { await nums[1].click(); await nums[1].type("90"); }
await sleep(500);
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(6000);
const salon = await db.salon.findFirst({ where: { ownerId: customer!.id }, select: { id: true, avatarUrl: true, photos: true, status: true } });
console.log(JSON.stringify({ avatarShownInForm: avatarShown, salon, url: page.url() }, null, 1));
await b.close();
await db.$disconnect();
