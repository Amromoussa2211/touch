/**
 * Landing page shots: mobile (dark) full page, desktop (dark), and light mode.
 *   npx tsx scripts/shot-landing.mts
 */
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--lang=ar-EG"],
});

async function shoot(width: number, height: number, scale: number, out: string, theme: "dark" | "light", mobile: boolean) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: scale, isMobile: mobile, hasTouch: mobile });
  await page.goto(`${BASE}/landing`, { waitUntil: "networkidle0" });
  await sleep(1200);
  await page.evaluate((t) => localStorage.setItem("touch-landing-theme", t), theme);
  await page.reload({ waitUntil: "networkidle0" });
  await sleep(4800); // the app's splash overlay finishes
  // scroll through once so every reveal fires, then back to the top
  const h = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < h; y += Math.round(height * 0.8)) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await sleep(260);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await sleep(900);
  await page.screenshot({ path: out, fullPage: true });
  const info = await page.evaluate(() => ({
    height: document.body.scrollHeight,
    revealed: document.querySelectorAll("[data-reveal].is-in").length,
    total: document.querySelectorAll("[data-reveal]").length,
    numbers: [...document.querySelectorAll("#numbers .card")].map((c) => (c.textContent || "").trim().slice(0, 40)),
  }));
  console.log(out, JSON.stringify(info));
  await page.close();
}

await shoot(390, 844, 2, "/downloads/landing-mobile-dark.png", "dark", true);
await shoot(1440, 900, 1.5, "/downloads/landing-desktop-dark.png", "dark", false);
await shoot(390, 844, 2, "/downloads/landing-mobile-light.png", "light", true);

await browser.close();
