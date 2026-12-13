import { PrismaClient } from "@prisma/client";
import puppeteer from "puppeteer-core";
import { createHmac } from "node:crypto";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const cust = await db.user.findUnique({ where: { phone: "01055556666" } });
const stylist = await db.user.findUnique({ where: { phone: "01122334455" } });
console.log("customer:", cust?.name, "| stylist owner:", stylist?.name);
const owner = await db.user.findUnique({ where: { phone: "01000000002" } });
const payload = Buffer.from(JSON.stringify({ userId: owner!.id, role: owner!.role, name: owner!.name, phone: owner!.phone })).toString("base64url");
const sig = createHmac("sha256", process.env.SESSION_SECRET ?? "dev-only-secret").update(payload).digest("base64url");
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu","--hide-scrollbars","--lang=ar-EG"] });
const p = await b.newPage();
await p.setViewport({ width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(() => { try { sessionStorage.setItem("touch_splash_seen","1"); } catch {} });
await b.setCookie({ name: "touch_session", value: `${payload}.${sig}`, domain: "127.0.0.1", path: "/", httpOnly: true });
for (const [path, name] of [["/owner/customers","d-customers"],["/owner/customers/" + cust!.id,"d-customer-file"]] as const) {
  await p.goto("http://127.0.0.1:3100" + path, { waitUntil: "networkidle0" });
  await sleep(600);
  await p.screenshot({ path: `shots/${name}.png`, fullPage: true });
  const txt = await p.evaluate(() => document.body.innerText);
  console.log(path, "has هاجر:", txt.includes("هاجر مصطفي"), "| has نور الهدى:", txt.includes("نور الهدى"));
}
await b.close(); await db.$disconnect();
