/** bottom slack + largest inner gap per screen, at the video size and a small phone */
import { PrismaClient } from "@prisma/client";
import puppeteer from "puppeteer-core";
import { createHmac } from "node:crypto";
const BASE = "http://127.0.0.1:3100";
const db = new PrismaClient();
const sign = (u: any) => {
  const payload = Buffer.from(JSON.stringify({ userId: u.id, role: u.role, name: u.name, phone: u.phone })).toString("base64url");
  return `${payload}.${createHmac("sha256", process.env.SESSION_SECRET ?? "dev-only-secret").update(payload).digest("base64url")}`;
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const cust = await db.user.findUnique({ where: { phone: "01000000003" } });
const owner = await db.user.findUnique({ where: { phone: "01000000002" } });
const admin = await db.user.findUnique({ where: { phone: "01000000001" } });
const salon = await db.salon.findFirst({ where: { slug: "layla-beauty" } });
const booking = await db.booking.findFirst({ where: { customerId: cust!.id }, orderBy: { startsAt: "desc" } });
const pages: [string, any][] = [
  ["/welcome", null], ["/login", null], ["/login/otp", "pending"], ["/login/name", "pending"],
  ["/", cust], ["/search", cust], ["/map", cust], ["/bookings", cust], ["/notifications", cust], ["/account", cust],
  [`/salon/${salon!.slug}`, cust], [`/salon/${salon!.slug}/book`, cust], [`/booking/${booking!.id}`, cust],
  ["/join/stylist", null],
  ["/owner", owner], ["/owner/customers", owner], ["/owner/card", owner], ["/owner/subscription", owner],
  ["/admin", admin], ["/admin/salons", admin], ["/admin/requests", admin], ["/admin/revenue", admin],
  ["/admin/commissions", admin], ["/admin/invoices", admin], ["/admin/users", admin], ["/admin/model", admin],
];
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--disable-gpu","--hide-scrollbars","--lang=ar-EG"] });
const rows: string[] = [];
for (const s of [{ w: 540, h: 960, tag: "540x960" }, { w: 375, h: 667, tag: "375x667" }]) {
  for (const [path, who] of pages) {
    const p = await b.newPage();
    await p.setViewport({ width: s.w, height: s.h, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await p.evaluateOnNewDocument(() => { try { sessionStorage.setItem("touch_splash_seen","1"); } catch {} });
    for (const c of await p.cookies()) await p.deleteCookie(c);
    if (who === "pending") await b.setCookie({ name: "touch_pending_phone", value: "01000000003", domain: "127.0.0.1", path: "/" });
    else if (who) await b.setCookie({ name: "touch_session", value: sign(who), domain: "127.0.0.1", path: "/", httpOnly: true });
    await p.goto(`${BASE}${path}`, { waitUntil: "networkidle0" });
    await sleep(500);
    const m = await p.evaluate(`(() => {
      const vh = window.innerHeight;
      const vis = function (el) {
        const st = getComputedStyle(el);
        if (st.position === "fixed" || st.position === "sticky") return false;
        if (st.display === "none" || st.visibility === "hidden" || Number(st.opacity) === 0) return false;
        const r = el.getBoundingClientRect();
        return r.width > 20 && r.height > 6;
      };
      const txt = function (el) { return (el.textContent || "").trim().length > 0; };
      const tags = ["BUTTON", "A", "INPUT", "LABEL", "P", "H1", "H2", "H3", "SPAN", "IMG", "TEXTAREA"];
      const leaves = Array.from(document.querySelectorAll(tags.join(","))).filter(vis)
        .filter(function (el) { return txt(el) || el.tagName === "INPUT" || el.tagName === "IMG"; });
      let bottom = 0;
      for (const el of leaves) bottom = Math.max(bottom, el.getBoundingClientRect().bottom + window.scrollY);
      return { vh: vh, docH: document.documentElement.scrollHeight, contentBottom: Math.round(bottom) };
    })()`);
    const slack = m.docH > m.vh + 2 ? 0 : Math.max(0, m.vh - m.contentBottom);
    rows.push(`${s.tag.padEnd(8)} ${path.padEnd(26)} slack=${String(slack).padStart(4)}  doc=${m.docH}${m.docH > m.vh ? " (scrolls)" : ""}`);
    await p.close();
  }
}
console.log(rows.join("\n"));
await b.close(); await db.$disconnect();
