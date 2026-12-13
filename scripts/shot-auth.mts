/** the signup screens (code + name/district/photo) at the video size and a small phone */
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu","--hide-scrollbars","--lang=ar-EG"] });
for (const s of [{ w: 540, h: 960, tag: "tall" }, { w: 375, h: 667, tag: "small" }]) {
  const p = await b.newPage();
  await p.setViewport({ width: s.w, height: s.h, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.evaluateOnNewDocument(() => { try { sessionStorage.setItem("touch_splash_seen","1"); } catch {} });
  await b.setCookie({ name: "touch_pending_phone", value: "01000000003", domain: "127.0.0.1", path: "/" });
  await p.goto(`${BASE}/login/otp`, { waitUntil: "networkidle0" });
  await sleep(400);
  await p.screenshot({ path: `shots/a-otp-${s.tag}.png`, fullPage: true });
  await p.goto(`${BASE}/login/name`, { waitUntil: "networkidle0" });
  await sleep(400);
  await p.screenshot({ path: `shots/a-name-${s.tag}.png`, fullPage: true });
  await p.close();
}
console.log("done");
await b.close();
