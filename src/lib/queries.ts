import { notFound } from "next/navigation";
import { unstable_cache } from "next/cache";
import { db } from "./db";
import { cairoParts, partsIn, utcFromZoned } from "./format";
import { commissionFor } from "./money";
import { getLocale } from "./locale";
import { segmentByKey, serviceWhere } from "./wheel";

export const CATS = [
  { key: "all", label: "الكل", labelEn: "All" },
  { key: "NAILS", label: "منيكير", labelEn: "Nails" },
  { key: "LASHES", label: "رموش", labelEn: "Lashes" },
  { key: "HAIR", label: "شعر", labelEn: "Hair" },
  { key: "MAKEUP", label: "مكياج", labelEn: "Makeup" },
  { key: "SPA", label: "سبا", labelEn: "Spa" },
] as const;

const salonInclude = { services: { where: { isActive: true }, orderBy: { sortOrder: "asc" as const } } };

/**
 * Swap the Arabic row for its English copy when the app is in English.
 * The English columns are real names ("Layla Beauty Salon"), not machine transliteration,
 * and anything without one keeps the Arabic so nothing ever renders empty.
 */
export function localized<T extends Record<string, any>>(salon: T, en: boolean): T {
  if (!en) return salon;
  const out: any = { ...salon };
  if (salon.nameEn) out.name = salon.nameEn;
  if (salon.taglineEn) out.tagline = salon.taglineEn;
  if (salon.districtEn) out.district = salon.districtEn;
  if (salon.areaEn) out.area = salon.areaEn;
  if (salon.cityEn) out.city = salon.cityEn;
  if (salon.addressEn) out.address = salon.addressEn;
  if (salon.bioEn) out.bio = salon.bioEn;
  if (Array.isArray(salon.specialties) && Array.isArray(salon.specialtiesEn) && salon.specialtiesEn.length) {
    out.specialties = salon.specialties.map((v: string, i: number) => salon.specialtiesEn[i] || v);
  }
  if (Array.isArray(salon.services)) out.services = salon.services.map((v: any) => ({ ...v, name: v.nameEn ?? v.name, note: v.noteEn ?? v.note }));
  if (Array.isArray(salon.staff)) out.staff = salon.staff.map((v: any) => ({ ...v, name: v.nameEn ?? v.name, title: v.titleEn ?? v.title }));
  if (Array.isArray(salon.reviews)) out.reviews = salon.reviews.map((v: any) => ({ ...v, text: v.textEn ?? v.text }));
  return out as T;
}

/**
 * The rating and the review count are read from the reviews table every time a page
 * needs them, so the number on screen always matches the list underneath it.
 */
export async function reviewStats(ids: string[]) {
  if (!ids.length) return new Map<string, { rating: number; reviewCount: number }>();
  const rows = await db.review.groupBy({
    by: ["salonId"],
    where: { salonId: { in: ids } },
    _count: { _all: true },
    _avg: { rating: true },
  });
  return new Map(rows.map((r) => [r.salonId, { rating: r._avg.rating ?? 0, reviewCount: r._count._all }]));
}

/** overwrite the stored counters with the live ones */
function applyStats<T extends { id: string; rating: number; reviewCount: number }>(
  row: T,
  stats: Map<string, { rating: number; reviewCount: number }>,
) {
  const s = stats.get(row.id);
  return s ? { ...row, rating: s.rating, reviewCount: s.reviewCount } : { ...row, rating: 0, reviewCount: 0 };
}

export async function isEnglish() {
  return (await getLocale()) === "en";
}

const listSalonsCached = unstable_cache(
  async (optsKey: string) => {
    const opts = JSON.parse(optsKey) as { q?: string; cat?: string; sort?: string; take?: number; who?: string; country?: string; seg?: string };
    const { q, cat, sort = "rating", take = 20, who = "all", seg } = opts;
    // only approved pages are visible to customers: a pending or rejected stylist stays hidden
    const where: any = { hiddenFromSearch: false, isSuspended: false, status: "APPROVED", country: opts.country ?? "EG" };
    if (who === "individual") where.type = "INDIVIDUAL";
    if (who === "salon") where.type = { in: ["SALON", "SPA"] };
    const segDef = segmentByKey(seg);
    if (segDef) where.services = { some: serviceWhere(segDef) };
    else if (cat && cat !== "all") where.services = { some: { category: cat, isActive: true } };
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { nameEn: { contains: q, mode: "insensitive" } },
        { district: { contains: q, mode: "insensitive" } },
        { districtEn: { contains: q, mode: "insensitive" } },
        { services: { some: { name: { contains: q, mode: "insensitive" }, isActive: true } } },
        { services: { some: { nameEn: { contains: q, mode: "insensitive" }, isActive: true } } },
        { tagline: { contains: q, mode: "insensitive" } },
        { taglineEn: { contains: q, mode: "insensitive" } },
      ];
    }
    const orderBy =
      sort === "distance" ? [{ distanceKm: "asc" as const }] : sort === "price" ? [{ priceFrom: "asc" as const }] : [{ rating: "desc" as const }];
    const rows = await db.salon.findMany({ where, orderBy, take, include: salonInclude });
    const stats = await reviewStats(rows.map((r) => r.id));
    return rows.map((r) => applyStats(r, stats));
  },
  ["list-salons"],
  { revalidate: 60, tags: ["salons"] },
);

/**
 * The listing is shared by every reader, so the query result is cached for a
 * minute; only the Arabic/English swap happens per request, after the cache.
 */
export async function listSalons(opts: { q?: string; cat?: string; sort?: string; take?: number; who?: string; country?: string; seg?: string } = {}) {
  const en = await isEnglish();
  const rows = await listSalonsCached(JSON.stringify(opts));
  return rows.map((r) => localized(r, en));
}

/** live numbers for the signup screens: approved providers and the countries they cover */
export async function providerStats() {
  const rows = await db.salon.findMany({
    where: { status: "APPROVED", hiddenFromSearch: false, isSuspended: false },
    select: { country: true },
  });
  return { providers: rows.length, countries: new Set(rows.map((r) => r.country)).size };
}

export async function pendingStylistCount() {
  return db.salon.count({ where: { type: "INDIVIDUAL", status: "PENDING" } });
}

/** the include the salon screen and its cache share */
const salonPageInclude = {
  ...salonInclude,
  staff: { orderBy: { sortOrder: "asc" as const } },
  offers: { where: { isActive: true }, orderBy: { sortOrder: "asc" as const } },
  reviews: { orderBy: { createdAt: "desc" as const }, take: 6, include: { customer: true } },
  owner: true,
};

/** the cache stores JSON, so the two dates a salon screen can touch come back as dates */
function reviveSalon<T>(row: T): T {
  if (!row) return row;
  const any = row as any;
  return {
    ...any,
    createdAt: any.createdAt ? new Date(any.createdAt) : any.createdAt,
    reviews: any.reviews?.map((r: any) => ({ ...r, createdAt: r.createdAt ? new Date(r.createdAt) : r.createdAt })),
  } as T;
}

const salonBySlugCached = unstable_cache(
  async (slug: string) => {
    const row = await db.salon.findUnique({ where: { slug }, include: salonPageInclude });
    if (!row) return null;
    const stats = await reviewStats([row.id]);
    return applyStats(row, stats);
  },
  ["salon-by-slug"],
  { revalidate: 60, tags: ["salons"] },
);

export async function getSalon(slug: string) {
  const row = reviveSalon(await salonBySlugCached(slug));
  if (!row) return row;
  return localized(row, await isEnglish());
}

export function dayWindow(date = new Date(), tz = "Africa/Cairo") {
  const p = partsIn(date, tz);
  const start = utcFromZoned(tz, p.y, p.m, p.d, 0, 0);
  const end = new Date(start.getTime() + 86400000);
  return { start, end };
}

export async function customerBookings(userId: string) {
  return db.booking.findMany({
    where: { customerId: userId },
    orderBy: { startsAt: "desc" },
    take: 40,
    include: { salon: true, service: true, staff: true, payment: true, review: true },
  });
}

export async function customerPendingCount(userId: string) {
  return db.booking.count({ where: { customerId: userId, status: "PENDING" } });
}

export async function customerLoyalty(userId: string) {
  return db.loyaltyCard.findFirst({ where: { customerId: userId }, include: { salon: true }, orderBy: { lastStampAt: "desc" } });
}

/** the slot rule, pure so a batched caller can reuse it without another query */
export function pickNextSlot(booked: Date[], service: any, now = new Date()) {
  const taken = new Set(booked.map((d) => d.toISOString()));
  for (let d = 0; d < 5; d++) {
    for (const h of [11, 12, 14, 16, 18, 19]) {
      const slot = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h, 0, 0);
      if (slot <= now) continue;
      if (!taken.has(slot.toISOString())) return { slot, service };
    }
  }
  return { slot: null, service };
}

export async function nextFreeSlot(salonId: string) {
  const now = new Date();
  const booked = await db.booking.findMany({
    where: { salonId, startsAt: { gte: now }, status: { in: ["PENDING", "CONFIRMED"] } },
    select: { startsAt: true },
  });
  const service = await db.service.findFirst({ where: { salonId }, orderBy: { sortOrder: "asc" } });
  return pickNextSlot(booked.map((b) => b.startsAt), service, now);
}

/**
 * Everything the salon screen renders, in two round-trips instead of seven: one
 * batch for the reader and the salon row, one for everything keyed on the salon
 * (live review stats, her favourite, the loyalty card, the next free slot, the
 * shop strip). The per-user rows stay out of the data cache on purpose.
 */
export async function salonPageData(slug: string, userId: string | null) {
  const noUser = userId ?? "__none__";
  const [user, row] = await db.$transaction([
    db.user.findUnique({ where: { id: noUser }, include: { salon: true } }),
    db.salon.findUnique({ where: { slug }, include: salonPageInclude }),
  ]);
  // a slug that does not exist is a 404, so this path never returns a half-built object
  if (!row) notFound();

  const favType = row.type === "INDIVIDUAL" ? "STYLIST" : row.type === "SPA" ? "SPA" : "SALON";
  const now = new Date();
  // each query is built on its own line so Prisma keeps its argument types, then
  // the batch sends them together as one round-trip
  const statsQ = db.review.groupBy({ by: ["salonId"], where: { salonId: row.id }, _count: { _all: true }, _avg: { rating: true } });
  const favoriteQ = db.favorite.findFirst({ where: { userId: noUser, targetType: favType, targetId: row.id }, select: { id: true } });
  const loyaltyQ = db.loyaltyCard.findFirst({ where: { customerId: noUser }, include: { salon: true }, orderBy: { lastStampAt: "desc" } });
  const bookedQ = db.booking.findMany({
    where: { salonId: row.id, startsAt: { gte: now }, status: { in: ["PENDING", "CONFIRMED"] } },
    select: { startsAt: true },
  });
  const serviceQ = db.service.findFirst({ where: { salonId: row.id }, orderBy: { sortOrder: "asc" } });
  const productsQ = db.product.findMany({ where: { salonId: row.id, isActive: true }, orderBy: [{ sortOrder: "asc" }], take: 6 });
  const [stats, favorite, loyalty, booked, firstService, products] = await db.$transaction([statsQ, favoriteQ, loyaltyQ, bookedQ, serviceQ, productsQ]);

  const statMap = new Map(stats.map((s) => [s.salonId, { rating: s._avg.rating ?? 0, reviewCount: s._count._all }]));
  const salon = localized(applyStats(row, statMap), await isEnglish());
  return {
    user,
    salon,
    saved: !!favorite,
    loyalty,
    next: pickNextSlot(booked.map((b) => b.startsAt), firstService, now),
    products,
  };
}

/* ---------------- owner ---------------- */

export async function ownerSalon(ownerId: string) {
  const row = await db.salon.findUnique({
    where: { ownerId },
    include: { services: { orderBy: { sortOrder: "asc" } }, offers: { where: { isActive: true }, orderBy: { sortOrder: "asc" } }, staff: true, subscription: true },
  });
  if (!row) return row;
  const stats = await reviewStats([row.id]);
  return applyStats(row, stats);
}

export async function ownerToday(salonId: string, tz = "Africa/Cairo") {
  const { start, end } = dayWindow(new Date(), tz);
  const tomorrowEnd = new Date(end.getTime() + 86400000);
  const bookings = await db.booking.findMany({
    where: { salonId, startsAt: { gte: start, lt: tomorrowEnd } },
    orderBy: { startsAt: "asc" },
    include: { customer: true, service: true, staff: true, payment: true },
  });
  return { bookings, start, end };
}

/** everything the owner's bookings tabs need, in one round trip */
export async function ownerLists(salonId: string, tz = "Africa/Cairo") {
  const now = new Date();
  const { start, end } = dayWindow(now, tz);
  const tomorrowEnd = new Date(end.getTime() + 86400000);
  const include = { customer: true, service: true, staff: true, payment: true } as const;
  const open = ["PENDING", "CONFIRMED"] as const;

  const [today, tomorrow, upcoming, done, missed] = await Promise.all([
    db.booking.findMany({ where: { salonId, startsAt: { gte: start, lt: end } }, orderBy: { startsAt: "asc" }, include }),
    db.booking.findMany({ where: { salonId, startsAt: { gte: end, lt: tomorrowEnd } }, orderBy: { startsAt: "asc" }, include }),
    db.booking.findMany({ where: { salonId, startsAt: { gte: tomorrowEnd }, status: { in: [...open] } }, orderBy: { startsAt: "asc" }, take: 30, include }),
    db.booking.findMany({ where: { salonId, status: { in: ["COMPLETED", "NO_SHOW", "DECLINED", "CANCELLED"] } }, orderBy: { startsAt: "desc" }, take: 20, include }),
    db.booking.findMany({
      where: { salonId, startsAt: { lt: now }, status: { in: [...open] } },
      orderBy: { startsAt: "desc" },
      take: 10,
      include,
    }),
  ]);
  return { today, tomorrow, upcoming, done, missed, start, end, now };
}

export async function ownerStats(salonId: string, tz = "Africa/Cairo") {
  const p = partsIn(new Date(), tz);
  const monthStart = utcFromZoned(tz, p.y, p.m, 1, 0, 0);
  // month-to-date: only what already happened counts as revenue
  const dayEnd = utcFromZoned(tz, p.y, p.m, p.d + 1, 0, 0);
  const month = await db.booking.findMany({
    where: { salonId, startsAt: { gte: monthStart, lt: dayEnd }, status: { in: ["CONFIRMED", "COMPLETED"] } },
    select: { price: true, status: true },
  });
  const pending = await db.booking.count({ where: { salonId, status: "PENDING" } });
  return {
    monthCount: month.length,
    monthRevenue: month.reduce((a, b) => a + b.price, 0),
    pending,
  };
}

export async function ownerCustomers(salonId: string, q?: string) {
  const rows = await db.user.findMany({
    where: {
      role: "CUSTOMER",
      bookings: { some: { salonId } },
      ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q } }] } : {}),
    },
    include: {
      bookings: { where: { salonId }, orderBy: { startsAt: "desc" }, select: { startsAt: true, price: true, status: true } },
      notes: { where: { salonId } },
      loyalty: { where: { salonId } },
    },
  });
  return rows
    .map((c) => ({
      ...c,
      visits: c.bookings.filter((b) => b.status === "COMPLETED").length,
      lastVisit: c.bookings[0]?.startsAt ?? null,
      spent: c.bookings.filter((b) => b.status === "COMPLETED").reduce((a, b) => a + b.price, 0),
      stamps: c.loyalty[0]?.stamps ?? 0,
      note: c.notes[0]?.text ?? null,
    }))
    .sort((a, b) => (b.lastVisit?.getTime() ?? 0) - (a.lastVisit?.getTime() ?? 0));
}

export async function customerProfile(salonId: string, customerId: string) {
  const customer = await db.user.findUnique({ where: { id: customerId } });
  if (!customer) return null;
  const bookings = await db.booking.findMany({
    where: { salonId, customerId },
    orderBy: { startsAt: "desc" },
    include: { service: true, staff: true, payment: true },
  });
  const note = await db.customerNote.findUnique({ where: { salonId_customerId: { salonId, customerId } } });
  const loyalty = await db.loyaltyCard.findUnique({ where: { salonId_customerId: { salonId, customerId } } });
  const redemptions = await db.loyaltyRedemption.findMany({
    where: { salonId, customerId },
    orderBy: { createdAt: "desc" },
    take: 10,
  });
  const done = bookings.filter((b) => b.status === "COMPLETED");
  // the next visit, not the last one: bookings come back newest-first
  const future = bookings
    .filter((b) => b.startsAt > new Date() && b.status !== "DECLINED")
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const upcoming = future[0];
  // the next visit that still needs its payment recorded
  const nextUnpaid = future.find((b) => !b.payment && b.status !== "CANCELLED") ?? null;
  return {
    customer,
    bookings,
    note: note?.text ?? null,
    loyalty,
    redemptions,
    nextUnpaid,
    visits: done.length,
    spent: done.reduce((a, b) => a + b.price, 0),
    upcoming,
  };
}

export async function subscriptionFor(salonId: string) {
  const [sub, invoices, ledger] = await Promise.all([
    db.salonSubscription.findUnique({ where: { salonId } }),
    db.invoice.findMany({ where: { salonId }, orderBy: { dueDate: "desc" }, take: 6 }),
    db.ledgerEntry.findMany({ where: { salonId, kind: "COMMISSION" }, orderBy: { occurredAt: "desc" }, take: 8, include: { booking: { include: { service: true } } } }),
  ]);
  const p = cairoParts(new Date());
  const monthStart = new Date(Date.UTC(p.y, p.m - 1, 1, -2, 0, 0));
  const monthCommission = await db.ledgerEntry.aggregate({
    where: { salonId, kind: "COMMISSION", occurredAt: { gte: monthStart } },
    _sum: { amount: true },
  });
  return { sub, invoices, ledger, monthCommission: monthCommission._sum.amount ?? 0 };
}

/* ---------------- admin ---------------- */

export async function platformStats() {
  const now = new Date();
  const p = cairoParts(now);
  const monthStart = new Date(Date.UTC(p.y, p.m - 1, 1, -2, 0, 0));

  const [subs, invoices, commissions, commissionRows, monthBookings, salons, cardPaid, cashPaid] = await Promise.all([
    db.salonSubscription.findMany({ include: { salon: true } }),
    db.invoice.findMany({ include: { salon: true }, orderBy: { dueDate: "desc" } }),
    db.ledgerEntry.aggregate({ where: { kind: "COMMISSION", occurredAt: { gte: monthStart } }, _sum: { amount: true } }),
    db.ledgerEntry.findMany({ where: { kind: "COMMISSION", occurredAt: { gte: monthStart } }, orderBy: { occurredAt: "desc" }, take: 12, include: { salon: true, booking: { include: { service: true } } } }),
    db.booking.groupBy({ by: ["salonId"], where: { startsAt: { gte: monthStart } }, _count: { _all: true }, _sum: { price: true } }),
    db.salon.findMany({ include: { subscription: true, owner: true }, orderBy: { rating: "desc" } }),
    db.payment.aggregate({ where: { method: "CARD", createdAt: { gte: monthStart } }, _sum: { amount: true } }),
    db.payment.aggregate({ where: { method: "CASH", createdAt: { gte: monthStart } }, _sum: { amount: true } }),
  ]);

  // salon subscriptions are one number; individual stylists pay no subscription; commissions are their own lines
  const salonSubs = subs.filter((s) => s.salon.type !== "INDIVIDUAL");
  const individualSubs = subs.filter((s) => s.salon.type === "INDIVIDUAL");
  const mrr = salonSubs.reduce((a, s) => a + s.price, 0);
  const individualMrr = individualSubs.reduce((a, s) => a + s.price, 0);
  const commissionTotal = commissions._sum.amount ?? 0;
  const stylists = salons.filter((s) => s.type === "INDIVIDUAL");
  const late = subs.filter((s) => s.status === "LATE");
  const counts = new Map(monthBookings.map((b) => [b.salonId, { count: b._count._all, revenue: b._sum.price ?? 0 }]));
  const top = [...counts.entries()]
    .map(([id, v]) => ({ salon: salons.find((s) => s.id === id)!, ...v }))
    .filter((x) => x.salon)
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  // what the customer paid, split by method: the salon keeps the service price, Touch keeps only card commission
  const collectedCard = cardPaid._sum.amount ?? 0;
  const collectedCash = cashPaid._sum.amount ?? 0;
  const platformRevenue = mrr + individualMrr + commissionTotal;

  return {
    mrr,
    individualMrr,
    commissionTotal,
    collectedCard,
    collectedCash,
    collectedTotal: collectedCard + collectedCash,
    platformRevenue,
    total: platformRevenue,
    subs: salonSubs,
    stylists,
    pendingStylists: stylists.filter((s) => s.status === "PENDING").length,
    invoices,
    salons,
    late,
    top,
    commissionRows,
  };
}

export async function monthlyRevenue() {
  const rows = await db.ledgerEntry.findMany({ select: { kind: true, amount: true, occurredAt: true } });
  const buckets = new Map<string, { sub: number; comm: number }>();
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getFullYear(), now.getMonth() - i, 1));
    buckets.set(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, { sub: 0, comm: 0 });
  }
  for (const r of rows) {
    const key = `${r.occurredAt.getUTCFullYear()}-${String(r.occurredAt.getUTCMonth() + 1).padStart(2, "0")}`;
    const b = buckets.get(key);
    if (!b) continue;
    if (r.kind === "SUBSCRIPTION") b.sub += r.amount;
    else b.comm += r.amount;
  }
  return [...buckets.entries()].map(([k, v]) => ({ key: k, month: Number(k.slice(5)), ...v, total: v.sub + v.comm }));
}

export async function adminUsers() {
  // role order is SUPER_ADMIN, SALON_OWNER, CUSTOMER, so a hard cap here silently cut every customer off the page
  return db.user.findMany({ orderBy: [{ role: "asc" }, { createdAt: "desc" }], take: 300, include: { salon: true } });
}

/** real totals per role: the list is capped, so counting its rows undercounts whoever sorts last */
export async function adminUserCounts() {
  const rows = await db.user.groupBy({ by: ["role"], _count: { _all: true } });
  return rows.reduce<Record<string, number>>((a, r) => ({ ...a, [r.role]: r._count._all }), {});
}

export { commissionFor };
