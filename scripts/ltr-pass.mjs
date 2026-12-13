import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
import fs from "node:fs";
const db = new PrismaClient();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const c = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu","--lang=en-US"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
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

const routes = [["/", "home"], ["/salon/orchid-spa", "salon"], ["/shop", "shop"], ["/salon/orchid-spa/book", "book"]];
const report = {};
for (const theme of ["light", "dark"]) {
  await page.setCookie({ name: "touch_theme", value: theme, domain: "127.0.0.1", path: "/" });
  await page.setCookie({ name: "touch_locale", value: "en", domain: "127.0.0.1", path: "/" });
  for (const [route, tag] of routes) {
    await page.goto("http://127.0.0.1:3100" + route, { waitUntil: "networkidle2" });
    await sleep(4200);
    const info = await page.evaluate(() => {
      const arabic = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        const t = (n.textContent || "").trim();
        if (!t || !/[\u0600-\u06FF]/.test(t)) continue;
        const el = n.parentElement;
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const st = getComputedStyle(el);
        if (st.visibility === "hidden" || st.display === "none") continue;
        arabic.push({ t: t.slice(0, 70), cls: (el.className || "").toString().slice(0, 60) });
      }
      const de = document.documentElement;
      return {
        dir: de.getAttribute("dir"), lang: de.getAttribute("lang"),
        scrollW: de.scrollWidth, clientW: de.clientWidth,
        arabic: arabic.slice(0, 25), arabicCount: arabic.length,
      };
    });
    report[`${tag}-${theme}`] = info;
    await page.screenshot({ path: `/downloads/ltr-${tag}-${theme}.png`, fullPage: true });
  }
}
fs.writeFileSync("/tmp/ltr-report.json", JSON.stringify(report, null, 1));
for (const [k, v] of Object.entries(report)) {
  console.log(k, "dir", v.dir, "lang", v.lang, "w", v.scrollW + "/" + v.clientW, "arabic", v.arabicCount);
  for (const a of v.arabic) console.log("   ", a.t, "|", a.cls);
}
await b.close(); await db.$disconnect();
