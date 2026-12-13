import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const customer = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" } });
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"], defaultViewport: { width: 390, height: 844 } });
const page = await browser.newPage();
await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await page.evaluate(() => { const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null; if (i) { i.value = ""; i.dispatchEvent(new Event("input", { bubbles: true })); } });
await page.type('input[name="phone"]', customer!.phone, { delay: 10 });
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 30000 });
const code = await page.evaluate(() => document.body.innerText.match(/(\d{6})/)?.[1] ?? "");
await page.focus('input[maxlength="1"]');
await page.keyboard.type(code, { delay: 20 });
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(2000);
await page.goto(`${BASE}/salon/nour-freelance`, { waitUntil: "networkidle2" });
await sleep(4500);
const info = await page.evaluate(() => {
  const hits = Array.from(document.querySelectorAll("div")).filter((d) => d.textContent?.trim() === "كوافيرة مستقلة");
  const cards = Array.from(document.querySelectorAll("div.rounded-\\[26px\\]"));
  return {
    labelCount: hits.length,
    labels: hits.map((h) => {
      const r = h.getBoundingClientRect();
      return { top: Math.round(r.top), h: Math.round(r.height), parentClass: h.parentElement?.className?.slice(0, 80) };
    }),
    flipCards: cards.length,
    flipRects: cards.map((c) => { const r = c.getBoundingClientRect(); return { top: Math.round(r.top), h: Math.round(r.height) }; }),
    bodyH: document.body.scrollHeight,
  };
});
console.log(JSON.stringify(info, null, 1));
await browser.close();
await db.$disconnect();
