import puppeteer from "puppeteer-core";
import { PrismaClient } from "@prisma/client";
const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"], defaultViewport: { width: 390, height: 844 } });

async function login(phone: string) {
  const page = await browser.newPage();
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle0" });
  await page.evaluate((v: string) => {
    const i = document.querySelector('input[name="phone"]') as HTMLInputElement;
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    set.call(i, v);
    i.dispatchEvent(new Event("input", { bubbles: true }));
  }, phone);
  await sleep(300);
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await page.waitForSelector('input[maxlength="1"]', { timeout: 30000 });
  const code = await page.evaluate(() => document.body.innerText.match(/(\d{6})/)?.[1] ?? "");
  await page.focus('input[maxlength="1"]');
  await page.keyboard.type(code, { delay: 15 });
  await page.evaluate(() => (document.querySelector("form button[type=submit]") as HTMLElement)?.click());
  await sleep(2500);
  return page;
}
async function shot(page: any, url: string, name: string) {
  await page.goto(`${BASE}${url}`, { waitUntil: "networkidle2" });
  await sleep(3000);
  await page.waitForFunction(() => getComputedStyle(document.body).transform === "none" && document.querySelector(".splash-logo") === null, { timeout: 15000 }).catch(() => {});
  await sleep(1200);
  await page.screenshot({ path: `/downloads/${name}.png`, fullPage: true, captureBeyondViewport: false });
  const txt = await page.evaluate(() => document.body.innerText.slice(0, 240).replace(/\n+/g, " | "));
  console.log(name, "→", txt);
}

const owner = await db.user.findFirst({ where: { role: "SALON_OWNER", salon: { slug: "siren-spa" } }, select: { phone: true } });
const customer = await db.user.findFirst({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "asc" }, select: { phone: true } });
const admin = await db.user.findFirst({ where: { role: "SUPER_ADMIN" }, select: { phone: true } });
const prod = await db.product.findFirst({ where: { stock: { gt: 0 } }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } });
const lastOrder = await db.order.findFirst({ where: { salonId: { not: null } }, orderBy: { createdAt: "desc" }, select: { number: true } });

const o = await login(owner!.phone);
await shot(o, "/owner/products", "shop-owner-products");
await shot(o, "/owner/orders", "shop-owner-orders");
await o.close();

const a = await login(admin!.phone);
await shot(a, "/admin/products", "shop-admin-products");
await shot(a, "/admin/orders", "shop-admin-orders");
await a.close();

const c = await login(customer!.phone);
await shot(c, `/shop/${prod!.id}`, "shop-product");
await shot(c, "/cart", "shop-cart");
await shot(c, `/orders?new=${lastOrder!.number}`, "shop-order-confirm");
await c.close();

await browser.close();
await db.$disconnect();
