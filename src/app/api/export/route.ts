import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { periodOf, salonStatement } from "@/lib/money-ledger";
import { ORDER_STATUS_LABEL } from "@/lib/shop";

/**
 * The data, out. One route, three readers, CSV that Excel opens in Arabic.
 *
 * A customer exports her own bookings. A salon exports its customers, its bookings and
 * its money. The platform exports any salon's, by id. Nothing here changes a record:
 * the export is read-only, and the numbers come from the same tables the screens read.
 */

const BOM = "\uFEFF";

function csv(rows: (string | number | null | undefined)[][]): string {
  const cell = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // CRLF: what Excel expects, and what keeps Arabic from breaking on a Windows machine
  return BOM + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

const stamp = (d: Date) => d.toISOString().slice(0, 10);

export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return new Response("unauthorized", { status: 401 });
  const url = new URL(req.url);
  const what = url.searchParams.get("what") ?? "bookings";
  const wanted = url.searchParams.get("salon") ?? "";
  const isAdmin = user.role === "SUPER_ADMIN";
  const isOwner = user.role === "SALON_OWNER";

  // whose rows: her own, her salon's, or the salon the admin named
  let salonId: string | null = null;
  if (isOwner) {
    const salon = await db.salon.findUnique({ where: { ownerId: user.id }, select: { id: true } });
    salonId = salon?.id ?? null;
    if (!salonId) return new Response("no salon", { status: 404 });
  } else if (isAdmin) {
    if (wanted) salonId = wanted;
  } else if (what !== "bookings") {
    return new Response("forbidden", { status: 403 });
  }

  if (what === "bookings" && !salonId) {
    // a customer: her own bookings, with the salon and what she paid
    const rows = await db.booking.findMany({
      where: { customerId: user.id },
      orderBy: { startsAt: "desc" },
      include: { salon: { select: { name: true } }, service: { select: { name: true } }, staff: { select: { name: true } }, payment: true },
    });
    const out: (string | number)[][] = [["التاريخ", "الوقت", "الصالون", "الخدمة", "الكوافيرة", "الحالة", "السعر", "الدفع"]];
    for (const b of rows) {
      out.push([
        stamp(b.startsAt),
        b.startsAt.toISOString().slice(11, 16),
        b.salon.name,
        b.service.name,
        b.staff?.name ?? "",
        b.status,
        b.price / 100,
        b.payment ? `${b.payment.method} · ${b.payment.amount / 100}` : "",
      ]);
    }
    return file(csv(out), `touch-my-bookings-${stamp(new Date())}.csv`);
  }

  if (!salonId) return new Response("missing salon", { status: 400 });
  const salon = await db.salon.findUnique({ where: { id: salonId }, select: { name: true, ownerId: true } });
  if (!salon) return new Response("not found", { status: 404 });
  // a salon owner only ever exports her own
  if (isOwner && salon.ownerId !== user.id) return new Response("forbidden", { status: 403 });

  if (what === "bookings") {
    const rows = await db.booking.findMany({
      where: { salonId },
      orderBy: { startsAt: "desc" },
      include: { customer: { select: { name: true, phone: true } }, service: { select: { name: true } }, staff: { select: { name: true } }, payment: true },
    });
    const out: (string | number)[][] = [["التاريخ", "الوقت", "العميلة", "الموبايل", "الخدمة", "الكوافيرة", "الحالة", "السعر", "الدفع"]];
    for (const b of rows) {
      out.push([
        stamp(b.startsAt),
        b.startsAt.toISOString().slice(11, 16),
        b.customer.name,
        b.customer.phone,
        b.service.name,
        b.staff?.name ?? "",
        b.status,
        b.price / 100,
        b.payment ? `${b.payment.method} · ${b.payment.amount / 100}` : "",
      ]);
    }
    return file(csv(out), `touch-bookings-${salon.name}-${stamp(new Date())}.csv`);
  }

  if (what === "customers") {
    const rows = await db.booking.findMany({
      where: { salonId },
      orderBy: { startsAt: "desc" },
      select: { customerId: true, startsAt: true, price: true, status: true, customer: { select: { name: true, phone: true } } },
    });
    const by = new Map<string, { name: string; phone: string; visits: number; spent: number; last: Date }>();
    for (const b of rows) {
      const cur = by.get(b.customerId) ?? { name: b.customer.name, phone: b.customer.phone, visits: 0, spent: 0, last: b.startsAt };
      if (b.status === "COMPLETED") {
        cur.visits += 1;
        cur.spent += b.price;
      }
      if (b.startsAt > cur.last) cur.last = b.startsAt;
      by.set(b.customerId, cur);
    }
    const out: (string | number)[][] = [["العميلة", "الموبايل", "زيارات مكتملة", "إجمالي المصروف", "آخر ميعاد"]];
    for (const c of [...by.values()].sort((a, b) => b.last.getTime() - a.last.getTime())) {
      out.push([c.name, c.phone, c.visits, c.spent / 100, stamp(c.last)]);
    }
    return file(csv(out), `touch-customers-${salon.name}-${stamp(new Date())}.csv`);
  }

  if (what === "money") {
    const period = /^\d{4}-\d{2}$/.test(url.searchParams.get("period") ?? "") ? url.searchParams.get("period")! : periodOf();
    const st = await salonStatement(salonId, period);
    if (!st) return new Response("not found", { status: 404 });
    const out: (string | number)[][] = [
      [`كشف حساب ${salon.name} · ${period}`],
      [],
      ["البند", "المبلغ بالجنيه"],
      // the same three blocks the screen shows, in the same order, so a reader who
      // exports the statement reads what she read on the phone. One sign rule as well:
      // every figure is positive, and a line that takes money away says so in its label.
      ...st.blocks.flatMap((b) => [
        [b.ar, ""],
        ...b.lines.map((l) => [`  ${l.ar}${l.amount < 0 ? " — خصم" : ""}`, Math.abs(l.amount) / 100] as (string | number)[]),
        [b.totalAr, b.total / 100] as (string | number)[],
        [],
      ]),
      [st.net > 0 ? "النتيجة — مستحق لك" : st.net < 0 ? "النتيجة — مستحق عليك للمنصة" : "النتيجة — الحساب متساوي", Math.abs(st.net) / 100],
      ["اتحوّل", st.transferred / 100],
      [st.balance > 0 ? "الباقي لك" : st.balance < 0 ? "الباقي عليك" : "مفيش باقي", Math.abs(st.balance) / 100],
      [],
      ["التوصيل — خط المنصة (مش من حقك ولا عليك)", st.delivery.fee / 100],
      ["  منه مع المنصة", st.delivery.withPlatform / 100],
      ["  منه استلمتيه كاش", st.delivery.withSalon / 100],
      [],
      ["التحويلات المسجّلة", "المبلغ", "الطريقة", "المرجع", "التاريخ"],
      ...st.transfers.map((t) => [st.period, t.amount / 100, t.method, t.reference ?? "", stamp(t.recordedAt)]),
    ];
    return file(csv(out), `touch-money-${salon.name}-${period}.csv`);
  }

  if (what === "orders") {
    const rows = await db.orderSeller.findMany({
      where: { salonId },
      orderBy: { createdAt: "desc" },
      include: { order: { select: { number: true, createdAt: true, paymentMethod: true, address: true } } },
    });
    const out: (string | number)[][] = [["رقم الطلب", "التاريخ", "الحالة", "الدفع", "مجموع الأسطر", "العمولة", "الصافي", "الكاش اتحصل", "العنوان"]];
    for (const r of rows) {
      out.push([
        r.order.number,
        stamp(r.order.createdAt),
        ORDER_STATUS_LABEL[r.status]?.ar ?? r.status,
        r.order.paymentMethod,
        r.subtotal / 100,
        r.commission / 100,
        (r.subtotal - r.commission) / 100,
        r.codCollectedAt ? stamp(r.codCollectedAt) : "",
        r.order.address ?? "",
      ]);
    }
    return file(csv(out), `touch-orders-${salon.name}-${stamp(new Date())}.csv`);
  }

  return new Response("unknown export", { status: 400 });
}

function file(body: string, name: string) {
  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      // the filename is Arabic-safe through RFC 5987
      "content-disposition": `attachment; filename="touch-export.csv"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "cache-control": "no-store",
    },
  });
}
