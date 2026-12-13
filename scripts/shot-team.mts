/**
 * Screenshots for the "team with photos" item: the salon card's team strip and the
 * stylist picker on the booking screen. 540x960 @2x, from the running app.
 *
 *   npx tsx scripts/shot-team.mts
 */
import puppeteer from "puppeteer-core";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3100";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=2", "--lang=ar-EG"],
  defaultViewport: { width: 540, height: 960, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
});
const page = await browser.newPage();

await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
await page.evaluate(() => {
  const i = document.querySelector('input[name="phone"]') as HTMLInputElement | null;
  if (i) {
    i.value = "";
    i.dispatchEvent(new Event("input", { bubbles: true }));
  }
});
await page.type('input[name="phone"]', "01000000003", { delay: 45 });
await sleep(350);
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await page.waitForSelector('input[maxlength="1"]', { timeout: 20000 });
  const demoCode = await page.evaluate(() => {
    const m = document.body.innerText.match(/كود ديمو[\s\S]{0,80}?(\d{6})/);
    return m ? m[1] : "";
  });
await page.focus('input[maxlength="1"]');
await page.keyboard.type(demoCode, { delay: 140 });
await sleep(350);
await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
await sleep(2200);

// 1. the salon card, team strip in view
await page.goto(`${BASE}/salon/layla-beauty`, { waitUntil: "networkidle0" });
await sleep(1200);
const teamInfo = await page.evaluate(() => {
  const h = [...document.querySelectorAll("h2")].find((e) => (e.textContent || "").trim() === "الفريق");
  if (!h) return { ok: false, cards: 0, photos: [] as string[] };
  h.scrollIntoView({ block: "center" });
  const cards = [...document.querySelectorAll("h2")].find((e) => (e.textContent || "").trim() === "الفريق")!.parentElement!.nextElementSibling!;
  const imgs = [...cards.querySelectorAll("img")].map((i) => (i as HTMLImageElement).getAttribute("src"));
  return { ok: true, cards: cards.children.length, photos: imgs };
});
await sleep(700);
console.log("team strip:", JSON.stringify(teamInfo));
await page.screenshot({ path: "/downloads/team-salon-card.png" });

// 2. the booking screen: pick a named stylist
await page.goto(`${BASE}/salon/layla-beauty/book`, { waitUntil: "networkidle0" });
await sleep(900);
const picker = await page.evaluate(() => {
  const h = [...document.querySelectorAll("h3")].find((e) => (e.textContent || "").trim() === "اختاري الكوافيرة");
  if (!h) return { ok: false, buttons: 0 };
  h.scrollIntoView({ block: "center" });
  const row = h.parentElement!.nextElementSibling!;
  const btns = [...row.querySelectorAll("button")];
  (btns[2] as HTMLElement)?.click();
  return { ok: true, buttons: btns.length, names: btns.map((b) => (b.textContent || "").trim()) };
});
await sleep(700);
console.log("picker:", JSON.stringify(picker));
await page.screenshot({ path: "/downloads/team-stylist-picker.png" });

// 3. the summary line, after picking
const summary = await page.evaluate(() => {
  const rows = [...document.querySelectorAll("div")].filter((d) => (d.textContent || "").trim().startsWith("الكوافيرة") && d.children.length === 2);
  const row = rows[rows.length - 1];
  if (!row) return { ok: false };
  row.scrollIntoView({ block: "center" });
  return { ok: true, text: (row.textContent || "").trim() };
});
await sleep(600);
console.log("summary:", JSON.stringify(summary));
await page.screenshot({ path: "/downloads/team-booking-summary.png" });

await browser.close();
console.log("done");
