/**
 * Loyalty reward end to end: the demo customer's card is full, the salon spends it,
 * the visit records at zero, the ledger gets a REWARD line, the card goes back to zero,
 * and the redemption stays in the customer's file.
 * Usage: npx tsx scripts/check-reward.mts
 */
import { PrismaClient } from "@prisma/client";
import puppeteer from "puppeteer-core";
import { createHmac } from "node:crypto";

const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function tokenFor(u: { id: string; role: string; name: string; phone: string }) {
  const payload = Buffer.from(JSON.stringify({ userId: u.id, role: u.role, name: u.name, phone: u.phone })).toString("base64url");
  const sig = createHmac("sha256", process.env.SESSION_SECRET ?? "dev-only-secret").update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

const owner = await db.user.findUnique({ where: { phone: "01000000002" } });
const customer = await db.user.findUnique({ where: { phone: "01000000003" } });
const salon = await db.salon.findUnique({ where: { ownerId: owner.id } });
const cardBefore = await db.loyaltyCard.findUnique({ where: { salonId_customerId: { salonId: salon.id, customerId: customer.id } } });
console.log(`before: stamps ${cardBefore.stamps}/${cardBefore.total}`);
// test setup: put the card at full so the reward path can be exercised in one run
if (cardBefore.stamps < cardBefore.total) {
  await db.loyaltyCard.update({ where: { id: cardBefore.id }, data: { stamps: cardBefore.total } });
  console.log("test setup: card filled to full");
}

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();
await browser.setCookie({ name: "touch_session", value: tokenFor(owner), domain: "127.0.0.1", path: "/", httpOnly: true });

await page.goto(`${BASE}/owner/customers/${customer.id}`, { waitUntil: "networkidle0" });
await sleep(500);
await page.screenshot({ path: "shots/p5-customer-file-reward.png" });

await page.goto(`${BASE}/owner/customers/${customer.id}/pay`, { waitUntil: "networkidle0" });
await sleep(500);
await page.screenshot({ path: "shots/p5-pay-reward-ready.png" });
const hasReward = (await page.evaluate(() => document.body.innerText)).includes("مكافأة جاهزة");
const clicked = await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").includes("استخدمي المكافأة"));
  if (b) {
    b.click();
    return true;
  }
  return false;
});
await sleep(2500);
await page.screenshot({ path: "shots/p5-reward-used.png" });

const cardAfter = await db.loyaltyCard.findUnique({ where: { salonId_customerId: { salonId: salon.id, customerId: customer.id } } });
const redemptions = await db.loyaltyRedemption.count({ where: { salonId: salon.id, customerId: customer.id } });
const rewardLines = await db.ledgerEntry.findMany({ where: { salonId: salon.id, kind: "REWARD" }, select: { amount: true, description: true } });
const zeroVisit = await db.booking.findFirst({ where: { salonId: salon.id, customerId: customer.id, price: 0 }, select: { id: true, status: true } });

console.log(JSON.stringify({
  rewardReadyShown: hasReward,
  clicked,
  stampsAfter: `${cardAfter.stamps}/${cardAfter.total}`,
  redemptions,
  rewardLedgerLines: rewardLines.length,
  rewardAmounts: rewardLines.map((l) => l.amount),
  zeroPriceVisit: zeroVisit ? zeroVisit.status : null,
}, null, 2));

await browser.close();
await db.$disconnect();
