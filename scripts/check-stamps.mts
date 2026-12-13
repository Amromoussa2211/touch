/** the stamp counter must stop at the limit and hand over to the reward */
import { PrismaClient } from "@prisma/client";
import puppeteer from "puppeteer-core";
import { createHmac } from "node:crypto";

const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const owner = await db.user.findUnique({ where: { phone: "01000000002" } });
const cust = await db.user.findUnique({ where: { phone: "01000000003" } });
const salon = await db.salon.findUnique({ where: { ownerId: owner.id } });
const key = { salonId_customerId: { salonId: salon.id, customerId: cust.id } };

const payload = Buffer.from(JSON.stringify({ userId: owner.id, role: owner.role, name: owner.name, phone: owner.phone })).toString("base64url");
const sig = createHmac("sha256", process.env.SESSION_SECRET ?? "dev-only-secret").update(payload).digest("base64url");

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await page.evaluateOnNewDocument(() => { try { sessionStorage.setItem("touch_splash_seen", "1"); } catch {} });
await browser.setCookie({ name: "touch_session", value: `${payload}.${sig}`, domain: "127.0.0.1", path: "/", httpOnly: true });

const before = (await db.loyaltyCard.findUnique({ where: key })).stamps;
const payOnce = async () => {
  await page.goto(`${BASE}/owner/customers/${cust.id}/pay`, { waitUntil: "networkidle0" });
  const shown = await page.evaluate(() => (document.body.innerText.match(/الختم\s*\d+\s*من\s*\d+/) ?? [""])[0]);
  await page.screenshot({ path: `shots/p6-pay-${Date.now()}.png` });
  await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => (b.textContent || "").includes("تم استلام"))?.click());
  await sleep(2200);
  return shown;
};

const shown1 = await payOnce();
const after1 = (await db.loyaltyCard.findUnique({ where: key })).stamps;
const shown2 = await payOnce().catch(() => "no second visit");
const after2 = (await db.loyaltyCard.findUnique({ where: key })).stamps;

console.log(JSON.stringify({ before, shown1, after1, shown2, after2, capped: after1 <= 10 && after2 <= 10 }, null, 2));
await browser.close();
await db.$disconnect();
