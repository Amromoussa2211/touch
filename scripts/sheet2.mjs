import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"], defaultViewport: { width: 1210, height: 1000 } });
const p = await b.newPage();
await p.goto("file:///tmp/g.html", { waitUntil: "load" });
await new Promise(r=>setTimeout(r,1200));
await p.screenshot({ path: "/downloads/pool-sheet.png", fullPage: true });
await b.close();
