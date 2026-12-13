import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const c = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const page = await b.newPage();
await page.goto("http://127.0.0.1:3100/login", { waitUntil: "networkidle0" });
await page.evaluate(() => { const i = document.querySelector('input[name="phone"]'); if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
await page.type('input[name="phone"]', c.phone, { delay: 10 });
await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 20000 });
const code = await page.evaluate(() => document.body.innerText.match(/(\d{6})/)?.[1] ?? "");
await page.focus('input[maxlength="1"]'); await page.keyboard.type(code, { delay: 20 });
await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
await sleep(2500);
await page.setCookie({ name: "touch_locale", value: "en", domain: "127.0.0.1", path: "/" });
const routes = ["/", "/search?q=salon", "/salon/nour-freelance", "/salon/layla-beauty/book", "/shop", "/bookings", "/account", "/map?cat=SPA", "/favorites", "/cart", "/orders", "/notifications"];
for (const r of routes) {
  await page.goto("http://127.0.0.1:3100" + r, { waitUntil: "networkidle2" });
  await sleep(4000);
  const info = await page.evaluate(() => {
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const t = (n.textContent || "").trim();
      if (!t || !/[\u0600-\u06FF]/.test(t)) continue;
      const el = n.parentElement; const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const st = getComputedStyle(el); if (st.visibility === "hidden" || st.display === "none") continue;
      out.push(t.slice(0, 60) + " ⟨" + (el.className || "").toString().slice(0, 34) + "⟩");
    }
    return { dir: document.documentElement.dir, ar: out };
  });
  console.log(r, "dir", info.dir, "arabic", info.ar.length);
  for (const a of info.ar.slice(0, 8)) console.log("   ", a);
}
await b.close(); await db.$disconnect();
