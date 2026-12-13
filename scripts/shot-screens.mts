/** the screens Amr called out, at the video size and at a small phone */
import { PrismaClient } from "@prisma/client";
import puppeteer from "puppeteer-core";
import { createHmac } from "node:crypto";
const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const u = await db.user.findUnique({ where: { phone: "01000000003" } });
const payload = Buffer.from(JSON.stringify({ userId: u!.id, role: u!.role, name: u!.name, phone: u!.phone })).toString("base64url");
const sig = createHmac("sha256", process.env.SESSION_SECRET ?? "dev-only-secret").update(payload).digest("base64url");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const sizes = [
  { w: 540, h: 960, tag: "tall" },
  { w: 375, h: 667, tag: "small" },
];
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu","--hide-scrollbars","--lang=ar-EG"] });
for (const s of sizes) {
  const p = await b.newPage();
  await p.setViewport({ width: s.w, height: s.h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.evaluateOnNewDocument(() => { try { sessionStorage.setItem("touch_splash_seen","1"); } catch {} });
  for (const [path, name] of [["/welcome","welcome"],["/login","login"],["/notifications","notifications"]] as const) {
    await p.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
    await sleep(500);
    await p.screenshot({ path: `shots/s-${name}-${s.tag}.png`, fullPage: true });
  }
  await b.setCookie({ name: "touch_session", value: `${payload}.${sig}`, domain: "127.0.0.1", path: "/", httpOnly: true });
  for (const [path, name] of [["/bookings","bookings"],["/account","account"],["/","home"]] as const) {
    await p.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
    await sleep(600);
    await p.screenshot({ path: `shots/s-${name}-${s.tag}.png`, fullPage: true });
  }
  for (const c of await p.cookies()) await p.deleteCookie(c);
  await p.close();
}
console.log("done");
await b.close(); await db.$disconnect();
