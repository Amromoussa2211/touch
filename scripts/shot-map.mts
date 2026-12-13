/** the map in each country, plus a search result from a foreign salon */
import { PrismaClient } from "@prisma/client";
import puppeteer from "puppeteer-core";
import { createHmac } from "node:crypto";
const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const u = await db.user.findUnique({ where: { phone: "01000000003" } });
const payload = Buffer.from(JSON.stringify({ userId: u.id, role: u.role, name: u.name, phone: u.phone })).toString("base64url");
const sig = createHmac("sha256", process.env.SESSION_SECRET ?? "dev-only-secret").update(payload).digest("base64url");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu","--hide-scrollbars","--force-device-scale-factor=2","--lang=ar-EG"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const p = await b.newPage();
await p.evaluateOnNewDocument(() => { try { sessionStorage.setItem("touch_splash_seen","1"); } catch {} });
await b.setCookie({ name: "touch_session", value: `${payload}.${sig}`, domain: "127.0.0.1", path: "/", httpOnly: true });
for (const [c, name] of [["EG","eg"],["SA","sa"],["AE","ae"],["CY","cy"]] as const) {
  await p.goto(`${BASE}/map?country=${c}`, { waitUntil: "networkidle2" });
  await sleep(3500); // tiles
  await p.screenshot({ path: `shots/map-${name}.png` });
}
await p.goto(`${BASE}/search?country=AE`, { waitUntil: "networkidle2" }).catch(() => {});
await sleep(1200);
await p.screenshot({ path: "shots/search-ae.png" });
console.log("done");
await b.close(); await db.$disconnect();
