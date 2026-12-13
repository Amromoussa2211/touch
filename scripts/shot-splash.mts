/** captures the splash at a few moments so the animation order can be checked by eye */
import puppeteer from "puppeteer-core";
const BASE = "http://127.0.0.1:3100";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu","--hide-scrollbars","--force-device-scale-factor=2","--lang=ar-EG"], defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } });
const p = await b.newPage();
await p.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
await sleep(420);  await p.screenshot({ path: "shots/p5-splash-1.png" });
await sleep(700);  await p.screenshot({ path: "shots/p5-splash-2.png" });
await sleep(700);  await p.screenshot({ path: "shots/p5-splash-3.png" });
await sleep(900);  await p.screenshot({ path: "shots/p5-splash-4.png" });
await sleep(1500); await p.screenshot({ path: "shots/p5-after-splash.png" });
const gone = await p.evaluate(() => !document.querySelector(".splash-logo"));
console.log("splash removed after fade:", gone);
await b.close();
