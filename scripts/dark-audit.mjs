import puppeteer from "puppeteer-core";
import fs from "node:fs";
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const BASE = "http://127.0.0.1:3100";
const which = process.argv[2] || "customer";

const ROUTES = {
  customer: ["/", "/search", "/salon/layla-beauty", "/salon/layla-beauty/book", "/booking/cmxl18lgv02qtfqknaw0vto3u",
             "/shop", "/shop/cmxl18n680alkfqknvnxo9tta", "/cart", "/orders", "/bookings", "/account", "/favorites", "/notifications", "/map", "/reminders"],
  owner: ["/owner", "/owner/offers", "/owner/offers/new", "/owner/customers", "/owner/products", "/owner/orders", "/owner/subscription", "/owner/card"],
  admin: ["/admin", "/admin/salons", "/admin/users", "/admin/orders", "/admin/commissions", "/admin/invoices", "/admin/revenue", "/admin/products"],
};
const PHONE = { customer: "01000002001", owner: "01000001001", admin: "01000000001" };

const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu"] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto(BASE + "/login", { waitUntil: "networkidle0" });
await page.evaluate(() => { const i = document.querySelector('input[name="phone"]'); if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
await page.type('input[name="phone"]', PHONE[which], { delay: 8 });
await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 25000 });
const code = await page.evaluate(() => document.body.innerText.match(/(\d{6})/)?.[1] ?? "");
await page.focus('input[maxlength="1"]');
await page.keyboard.type(code, { delay: 15 });
await page.evaluate(() => document.querySelector("form button[type=submit]")?.click());
await sleep(2200);
console.log("logged in as", which, "url:", page.url());

const auditFn = () => {
  const lum = (r, g, b) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
  const bgOf = (el) => {
    let n = el;
    while (n && n !== document.documentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage && cs.backgroundImage !== "none") return { grad: true };
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0.5) return c;
      n = n.parentElement;
    }
    const b = parse(getComputedStyle(document.body).backgroundColor) || { r: 255, g: 255, b: 255, a: 1 };
    return b;
  };
  const white = [], low = [], lightImg = [];
  const vw = innerWidth;
  for (const el of document.querySelectorAll("body *")) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.15) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) continue;
    if (r.bottom < -200 || r.top > 4000) continue;
    const bg = parse(cs.backgroundColor);
    if (bg && bg.a > 0.8 && bg.r > 200 && bg.g > 200 && bg.b > 200 && r.width * r.height > 3000) {
      white.push({ sel: el.tagName.toLowerCase() + "." + (el.className || "").toString().split(" ").slice(0, 3).join("."), w: Math.round(r.width), h: Math.round(r.height), text: (el.textContent || "").trim().slice(0, 30) });
    }
    if (el.children.length === 0 && (el.textContent || "").trim().length > 1) {
      const fg = parse(cs.color);
      const b = bgOf(el);
      if (fg && !b.grad && fg.a > 0.4) {
        const l1 = lum(fg.r, fg.g, fg.b), l2 = lum(b.r, b.g, b.b);
        const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        const size = parseFloat(cs.fontSize);
        if (ratio < (size >= 18 ? 2.6 : 3.0)) low.push({ text: (el.textContent || "").trim().slice(0, 34), ratio: Math.round(ratio * 10) / 10, color: cs.color, bg: `rgb(${b.r},${b.g},${b.b})`, size });
      }
    }
  }
  const de = document.documentElement;
  return { scrollW: de.scrollWidth, clientW: de.clientWidth, white: white.slice(0, 12), whiteCount: white.length, low: low.slice(0, 12), lowCount: low.length };
};

const out = {};
for (const locale of ["ar", "en"]) {
  for (const route of ROUTES[which]) {
    await page.setCookie({ name: "touch_locale", value: locale, domain: "127.0.0.1", path: "/" });
    await page.setCookie({ name: "touch_theme", value: "dark", domain: "127.0.0.1", path: "/" });
    let res;
    try {
      await page.goto(BASE + route, { waitUntil: "networkidle2", timeout: 30000 });
      await sleep(3000);
      res = await page.evaluate(auditFn);
    } catch (e) { res = { error: String(e).slice(0, 80) }; }
    const slug = route.replace(/^\//, "").replace(/\//g, "_") || "home";
    const file = `/downloads/dark2-${which}-${slug}-${locale}.png`;
    try { await page.screenshot({ path: file, captureBeyondViewport: false }); } catch {}
    out[`${which} ${locale} ${route}`] = res;
    console.log(locale, route, JSON.stringify({ w: res.whiteCount, l: res.lowCount, sw: res.scrollW, cw: res.clientW, err: res.error }));
  }
}
fs.writeFileSync(`/tmp/dark-${which}.json`, JSON.stringify(out, null, 1));
await browser.close();
console.log("done", which);
