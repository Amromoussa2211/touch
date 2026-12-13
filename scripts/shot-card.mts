/**
 * Screenshots of the salon card (front + flipped back) with a signed-in customer.
 * Signs the session cookie directly so the shot does not depend on the OTP screens.
 * Usage: npx tsx scripts/shot-card.mts [slug]
 */
import { PrismaClient } from "@prisma/client";
import puppeteer from "puppeteer-core";
import { createHmac } from "node:crypto";

const BASE = "http://127.0.0.1:3100";
const slug = process.argv[2] ?? "layla-beauty";
const db = new PrismaClient();
const user = await db.user.findUnique({ where: { phone: "01000000003" } });
if (!user) throw new Error("demo customer missing — run the seed");

const payload = Buffer.from(JSON.stringify({ userId: user.id, role: user.role, name: user.name, phone: user.phone })).toString("base64url");
const sig = createHmac("sha256", process.env.SESSION_SECRET ?? "dev-only-secret").update(payload).digest("base64url");
const token = `${payload}.${sig}`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await browser.setCookie({ name: "touch_session", value: token, domain: "127.0.0.1", path: "/", httpOnly: true });

await page.goto(`${BASE}/salon/${slug}`, { waitUntil: "networkidle0" });
await sleep(600);
const card = await page.$('[style*="perspective"]');
await card.screenshot({ path: "shots/p5-card-front.png" });
await card.click();
await sleep(900);
await card.screenshot({ path: "shots/p5-card-back.png" });
await page.screenshot({ path: "shots/p5-salon-flipped.png" });
console.log("wrote shots/p5-card-front.png, shots/p5-card-back.png, shots/p5-salon-flipped.png");
await browser.close();
await db.$disconnect();
