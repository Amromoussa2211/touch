import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"], defaultViewport: { width: 1240, height: 950 } });
const p = await b.newPage();
await p.goto("http://127.0.0.1:3100/__sheet.html", { waitUntil: "networkidle2" });
await new Promise(r=>setTimeout(r,5000)); await p.screenshot({ path: "/downloads/nour-sheet.png", fullPage: true });
await b.close();
