/** owner screens with the new customer avatar, video size + small phone */
import { PrismaClient } from "@prisma/client";
import puppeteer from "puppeteer-core";
import { createHmac } from "node:crypto";
const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const owner = await db.user.findUnique({ where: { phone: "01000000002" } });
const cust = await db.user.findUnique({ where: { phone: "01000000003" } });
const sign = (u: any) => {
  const payload = Buffer.from(JSON.stringify({ userId: u.id, role: u.role, name: u.name, phone: u.phone })).toString("base64url");
  const sig = createHmac("sha256", process.env.SESSION_SECRET ?? "dev-only-secret").update(payload).digest("base64url");
  return `${payload}.${sig}`;
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu","--hide-scrollbars","--lang=ar-EG"] });
for (const s of [{ w: 540, h: 960, tag: "tall" }, { w: 375, h: 667, tag: "small" }]) {
  const p = await b.newPage();
  await p.setViewport({ width: s.w, height: s.h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.evaluateOnNewDocument(() => { try { sessionStorage.setItem("touch_splash_seen","1"); } catch {} });
  await b.setCookie({ name: "touch_session", value: sign(owner), domain: "127.0.0.1", path: "/", httpOnly: true });
  for (const [path, name] of [["/owner","owner-dash"],["/owner/customers","owner-customers"],[`/owner/customers/${cust!.id}`,"owner-customer-file"]] as const) {
    await p.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
    await sleep(600);
    await p.screenshot({ path: `shots/o-${name}-${s.tag}.png`, fullPage: true });
  }
  for (const c of await p.cookies()) await p.deleteCookie(c);
  await p.close();
}
console.log("done");
await b.close(); await db.$disconnect();
