import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu","--hide-scrollbars","--lang=ar-EG"] });
for (const s of [{ w: 540, h: 960, tag: "540x960" }, { w: 375, h: 667, tag: "375x667" }]) {
  const p = await b.newPage();
  await p.setViewport({ width: s.w, height: s.h, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await p.evaluateOnNewDocument(() => { try { sessionStorage.setItem("touch_splash_seen","1"); } catch {} });
  await b.setCookie({ name: "touch_pending_phone", value: "01000000003", domain: "127.0.0.1", path: "/" });
  for (const path of ["/login", "/login/otp", "/login/name"]) {
    await p.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
    await sleep(400);
    const g = await p.evaluate(`(() => {
      const form = document.querySelector("form");
      if (!form) return "no form";
      const host = (form.querySelector("div.flex-1") || form);
      const kids = Array.from(host.children).filter(function (el) {
        const r = el.getBoundingClientRect();
        return r.height > 4 && getComputedStyle(el).position !== "fixed";
      }).map(function (el) { return el.getBoundingClientRect(); }).sort(function (a, c) { return a.top - c.top; });
      const gaps = [];
      for (let i = 1; i < kids.length; i++) gaps.push(Math.round(kids[i].top - kids[i - 1].bottom));
      return gaps.join(",");
    })()`);
    console.log(`${s.tag} ${path.padEnd(12)} gaps=${g}`);
  }
  await p.close();
}
await b.close();
