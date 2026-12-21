import { notFound } from "next/navigation";
import { unstable_cache } from "next/cache";
import { db } from "./db";
import { CONFIG } from "./config";
import { platformMrr } from "./mrr";
import { cairoParts, monthStartIn, partsIn, utcFromZoned } from "./format";
import { commissionFor } from "./money";
import { getLocale } from "./locale";
import { segmentByKey, serviceWhere } from "./wheel";
import { districtsForCountry } from "./districts";
import { unpublishedPhotoUrls } from "./photo-review";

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
/**
 * The images a public screen must not render, as a set of URLs: the ones the platform took
 * down, and the ones still waiting for approval (or turned down) in the photo queue.
 *
 * A flag is matched on the exact URL it was raised against, so a salon that replaces a
 * taken-down photo gets the new one shown without anyone clearing the old flag. Screens
 * ask once for the set, then render a plain block where the image would have been.
 */
export async function hiddenImageUrls(images: (string | null | undefined)[]): Promise<Set<string>> {
  const urls = [...new Set(images.filter((x): x is string => Boolean(x)))];
  if (urls.length === 0) return new Set();
  const [flags, waiting] = await Promise.all([
    db.mediaFlag.findMany({ where: { clearedAt: null, image: { in: urls } }, select: { image: true } }),
    unpublishedPhotoUrls(urls),
  ]);
  return new Set([...flags.map((f) => f.image), ...waiting]);
}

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
    const opts = JSON.parse(optsKey) as { q?: string; cat?: string; sort?: string; take?: number; who?: string; country?: string; seg?: string; area?: string };
    const { q, cat, sort = "rating", take = 20, who = "all", seg, area } = opts;
    // only approved pages are visible to customers: a pending or rejected stylist stays hidden
    const where: any = { hiddenFromSearch: false, isSuspended: false, status: "APPROVED", country: opts.country ?? "EG" };
    if (who === "individual") where.type = "INDIVIDUAL";
    if (who === "salon") where.type = { in: ["SALON", "SPA"] };
    const segDef = segmentByKey(seg);
    if (segDef) where.services = { some: serviceWhere(segDef) };
    else if (cat && cat !== "all") where.services = { some: { category: cat, isActive: true } };
    // a page whose owner account is deactivated is out of search, exactly like a hidden one
    const and: any[] = [{ OR: [{ ownerId: null }, { owner: { isActive: true } }] }];
    // nothing bookable above 0 EGP is not a result: a test page with no priced service never
    // reaches a customer, and nothing has to be deleted to keep it out
    and.push({ services: { some: { isActive: true, price: { gt: 0 } } } });
    // the box looks for a service, a salon or a stylist. The area is a filter of its own,
    // picked from the districts the salons in this market actually sit in.
    if (q) {
      and.push({
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { nameEn: { contains: q, mode: "insensitive" } },
          { services: { some: { name: { contains: q, mode: "insensitive" }, isActive: true } } },
          { services: { some: { nameEn: { contains: q, mode: "insensitive" }, isActive: true } } },
          { tagline: { contains: q, mode: "insensitive" } },
          { taglineEn: { contains: q, mode: "insensitive" } },
        ],
      });
    }
    if (area) and.push({ district: area });
    where.AND = and;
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
export async function listSalons(opts: { q?: string; cat?: string; sort?: string; take?: number; who?: string; country?: string; seg?: string; area?: string } = {}) {
  const en = await isEnglish();
  const rows = await listSalonsCached(JSON.stringify(opts));
  // a taken-down cover is blanked here, once, so every card on every list draws its
  // fallback instead of the image the platform removed
  const hidden = await hiddenImageUrls(rows.map((r) => r.coverPhoto));
  return rows.map((r) => localized(hidden.has(r.coverPhoto) ? { ...r, coverPhoto: "" } : r, en));
}

/**
 * The areas this market offers, with how many results each one has under the filters
 * already on.
 *
 * The list itself comes from src/lib/districts.ts, the same list the signup area step
 * and her profile screen offer, so the filter can never show an area she cannot pick or
 * miss one she can. The counts come from the rows, and a district an admin typed by hand
 * is appended after the list rather than dropped.
 */
export async function districtsFor(opts: { country: string; q?: string; cat?: string; who?: string; seg?: string }) {
  const { q, cat, who = "all", seg } = opts;
  const where: any = { hiddenFromSearch: false, isSuspended: false, status: "APPROVED", country: opts.country };
  if (who === "individual") where.type = "INDIVIDUAL";
  if (who === "salon") where.type = { in: ["SALON", "SPA"] };
  const segDef = segmentByKey(seg);
  if (segDef) where.services = { some: serviceWhere(segDef) };
  else if (cat && cat !== "all") where.services = { some: { category: cat, isActive: true } };
  const and: any[] = [{ OR: [{ ownerId: null }, { owner: { isActive: true } }] }];
  // the same rule as the list, so an area's count never promises a page the list will not show
  and.push({ services: { some: { isActive: true, price: { gt: 0 } } } });
  if (q) {
    and.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { nameEn: { contains: q, mode: "insensitive" } },
        { services: { some: { name: { contains: q, mode: "insensitive" }, isActive: true } } },
        { services: { some: { nameEn: { contains: q, mode: "insensitive" }, isActive: true } } },
        { tagline: { contains: q, mode: "insensitive" } },
        { taglineEn: { contains: q, mode: "insensitive" } },
      ],
    });
  }
  where.AND = and;
  const rows = await db.salon.groupBy({ by: ["district"], where, _count: { _all: true }, orderBy: { _count: { district: "desc" } } });
  const counts = new Map(
    rows.filter((r) => (r.district ?? "").trim().length > 0).map((r) => [r.district as string, r._count._all]),
  );
  const known = districtsForCountry(opts.country);
  const out = known.map((name) => ({ name, count: counts.get(name) ?? 0 }));
  for (const [name, count] of counts) if (!known.includes(name)) out.push({ name, count });
  return out;
}

/** live numbers for the signup screens: approved providers and the countries they cover */
export async function providerStats() {
  const rows = await db.salon.findMany({
    where: {
      status: "APPROVED",
      hiddenFromSearch: false,
      isSuspended: false,
      OR: [{ ownerId: null }, { owner: { isActive: true } }],
    },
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
  // a customer only ever sees the team she can actually book
  staff: { where: { isActive: true }, orderBy: { sortOrder: "asc" as const } },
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

/**
 * The services a salon offers right now, read from the table rather than from the cached salon.
 *
 * The salon screen is cached for a minute and every service row on it is a link to the booking
 * screen carrying the id the page was rendered with. The owner can hide or replace that service
 * while the cached page is still being served, so the booking screen - the one that decides the
 * price, the duration and which starts exist - reads the live list itself instead of inheriting
 * a list that may be a minute out of date.
 */
export async function liveServices(salonId: string) {
  const rows = await db.service.findMany({ where: { salonId, isActive: true }, orderBy: { sortOrder: "asc" } });
  const en = await isEnglish();
  return en ? rows.map((v) => ({ ...v, name: v.nameEn ?? v.name, note: v.noteEn ?? v.note })) : rows;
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

/**
 * How many bookings she has, counted from the table rather than from the page of 40 that the
 * list renders: a header that prints the length of a capped list is a number that lies.
 */
export async function customerBookingCounts(userId: string, now: Date = new Date()) {
  const [total, upcoming] = await Promise.all([
    db.booking.count({ where: { customerId: userId } }),
    db.booking.count({ where: { customerId: userId, startsAt: { gte: now }, status: { in: ["PENDING", "CONFIRMED"] } } }),
  ]);
  return { total, upcoming, past: total - upcoming };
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

/** a booking that was cancelled or refused is not an appointment any more */
export const LIVE_BOOKING: { notIn: ("CANCELLED" | "DECLINED")[] } = { notIn: ["CANCELLED", "DECLINED"] };

export async function ownerToday(salonId: string, tz = "Africa/Cairo") {
  const { start, end } = dayWindow(new Date(), tz);
  const tomorrowEnd = new Date(end.getTime() + 86400000);
  const bookings = await db.booking.findMany({
    where: { salonId, startsAt: { gte: start, lt: tomorrowEnd }, status: LIVE_BOOKING },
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
  // only what the dashboard draws: the customer's name, phone and avatar, the service
  // name, and whether a payment exists plus its method
  const include = {
    customer: { select: { name: true, phone: true, avatarUrl: true } },
    service: { select: { name: true } },
    payment: { select: { method: true } },
  } as const;
  const open = ["PENDING", "CONFIRMED"] as const;

  // today and tomorrow are one contiguous window: one round trip, split here.
  // A cancelled or refused booking stays out of it: the day's list, the tab's count and
  // tomorrow's expected money are all read off these rows, and an appointment that was
  // called off is none of those three. It still shows in "خلص", with every finished state.
  const [twoDays, upcoming, pendingLater, done, missed] = await Promise.all([
    db.booking.findMany({ where: { salonId, startsAt: { gte: start, lt: tomorrowEnd }, status: LIVE_BOOKING }, orderBy: { startsAt: "asc" }, include }),
    // every confirmed appointment after today, tomorrow included: one confirmed for tomorrow
    // is an upcoming appointment, and it used to fall in the gap between "today" and "later"
    db.booking.findMany({ where: { salonId, startsAt: { gte: end }, status: "CONFIRMED" }, orderBy: { startsAt: "asc" }, take: 50, include }),
    // a request for a day after tomorrow still needs an answer, and it is an answer to give
    // today, so it belongs with the other waiting requests rather than in the upcoming list
    db.booking.findMany({ where: { salonId, startsAt: { gte: tomorrowEnd }, status: "PENDING" }, orderBy: { startsAt: "asc" }, take: 20, include }),
    db.booking.findMany({ where: { salonId, status: { in: ["COMPLETED", "NO_SHOW", "UNRESOLVED", "DECLINED", "CANCELLED"] } }, orderBy: { startsAt: "desc" }, take: 20, include }),
    db.booking.findMany({
      where: { salonId, startsAt: { lt: now }, status: { in: [...open] } },
      orderBy: { startsAt: "desc" },
      take: 10,
      include,
    }),
  ]);
  const today = twoDays.filter((b) => b.startsAt < end);
  const tomorrow = twoDays.filter((b) => b.startsAt >= end);
  return { today, tomorrow, upcoming, pendingLater, done, missed, start, end, now };
}

export async function ownerStats(salonId: string, tz = "Africa/Cairo") {
  const p = partsIn(new Date(), tz);
  const monthStart = utcFromZoned(tz, p.y, p.m, 1, 0, 0);
  const monthEnd = utcFromZoned(tz, p.y, p.m + 1, 1, 0, 0);
  // "حجز الشهر ده" is the whole month, so a confirmed booking for tomorrow counts.
  // Revenue stays month-to-date: money not collected yet is not revenue.
  const dayEnd = utcFromZoned(tz, p.y, p.m, p.d + 1, 0, 0);
  const [month, pending] = await Promise.all([
    db.booking.findMany({
      where: { salonId, startsAt: { gte: monthStart, lt: monthEnd }, status: { in: ["CONFIRMED", "COMPLETED"] } },
      select: { price: true, status: true, startsAt: true },
    }),
    db.booking.count({ where: { salonId, status: "PENDING" } }),
  ]);
  return {
    monthCount: month.length,
    monthRevenue: month.filter((b) => b.startsAt < dayEnd).reduce((a, b) => a + b.price, 0),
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

/**
 * How far back a visit can still be paid from the client's file.
 *
 * The salon settles its money month by month, so sixty days covers the statement being
 * written and the one before it: a visit that missed its own statement can still be put
 * right, and anything older belongs to a closed statement, not to a button on her file
 * that would sit there every time the owner opens it.
 */
export const PAYABLE_DAYS = 60;

export async function customerProfile(salonId: string, customerId: string) {
  // none of these four depends on the customer row, so they all go in one round
  const [customer, bookings, note, loyalty, redemptions] = await Promise.all([
    db.user.findUnique({ where: { id: customerId } }),
    db.booking.findMany({
      where: { salonId, customerId },
      orderBy: { startsAt: "desc" },
      include: { service: true, staff: true, payment: true },
    }),
    db.customerNote.findUnique({ where: { salonId_customerId: { salonId, customerId } } }),
    db.loyaltyCard.findUnique({ where: { salonId_customerId: { salonId, customerId } } }),
    db.loyaltyRedemption.findMany({
      where: { salonId, customerId },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);
  if (!customer) return null;
  const done = bookings.filter((b) => b.status === "COMPLETED");
  // the next visit, not the last one: bookings come back newest-first
  const future = bookings
    .filter((b) => b.startsAt > new Date() && b.status !== "DECLINED")
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const upcoming = future[0];
  // Visits the owner can still take money for: they have happened, no payment row exists,
  // and nothing cancelled or declined them. Newest first, because the visit she just
  // finished is the one she means. A visit in the future is not here on purpose — the
  // money, the stamp and the commission are taken when she is in the salon, and the pay
  // screen refuses a booking before its own time.
  const payableFrom = new Date(Date.now() - PAYABLE_DAYS * 24 * 60 * 60 * 1000);
  const now = new Date();
  const unpaid = bookings
    .filter(
      (b) =>
        !b.payment &&
        b.status !== "CANCELLED" &&
        b.status !== "DECLINED" &&
        b.startsAt <= now &&
        b.startsAt >= payableFrom
    )
    .sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime());
  return {
    customer,
    bookings,
    note: note?.text ?? null,
    loyalty,
    redemptions,
    unpaid,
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
  const monthStart = monthStartIn("Africa/Cairo");
  const monthCommission = await db.ledgerEntry.aggregate({
    where: { salonId, kind: "COMMISSION", occurredAt: { gte: monthStart } },
    _sum: { amount: true },
  });
  return { sub, invoices, ledger, monthCommission: monthCommission._sum.amount ?? 0 };
}

/* ---------------- admin ---------------- */

export async function platformStats() {
  // the month is Cairo's calendar month, not the server's (UTC on Vercel) and not a fixed
  // UTC+2: Egypt moves to UTC+3 in summer, so a fixed offset moves the boundary by an hour
  const monthStart = monthStartIn("Africa/Cairo");

  // the subscription is read by the one module that owns it, so this screen and every
  // other one print the same number for the same month
  const [mr, invoices, commissions, commissionRows, monthBookings, salons, paidByMethod, commissionSalons, subscriptionCollected] = await Promise.all([
    platformMrr(),
    db.invoice.findMany({
      select: { id: true, status: true, dueDate: true, amount: true, salon: { select: { name: true, nameEn: true } } },
      orderBy: { dueDate: "desc" },
    }),
    db.ledgerEntry.aggregate({ where: { kind: "COMMISSION", occurredAt: { gte: monthStart } }, _sum: { amount: true } }),
    db.ledgerEntry.findMany({ where: { kind: "COMMISSION", occurredAt: { gte: monthStart } }, orderBy: { occurredAt: "desc" }, take: 12, include: { salon: true, booking: { include: { service: true } } } }),
    // a cancelled booking is not a booking: the ranking counts what the month actually held,
    // the same two states the salon's own "حجز الشهر ده" counts
    db.booking.groupBy({ by: ["salonId"], where: { startsAt: { gte: monthStart }, status: { in: ["CONFIRMED", "COMPLETED"] } }, _count: { _all: true }, _sum: { price: true } }),
    db.salon.findMany({
      select: { id: true, name: true, nameEn: true, district: true, districtEn: true, type: true, status: true, subscription: { select: { plan: true } } },
      orderBy: { rating: "desc" },
    }),
    // one pass over the month's payments instead of one per method
    db.payment.groupBy({ by: ["method"], where: { createdAt: { gte: monthStart } }, _sum: { amount: true } }),
    // the salons that actually carried commission this month: the only honest denominator
    // for "average commission per salon", since a salon with no card booking has no commission
    db.ledgerEntry.groupBy({ by: ["salonId"], where: { kind: "COMMISSION", occurredAt: { gte: monthStart } } }),
    // what the subscription actually collected this month, which is the other half of the
    // MRR story: contracted (MRR) and received (this) are two numbers, not one
    db.ledgerEntry.aggregate({ where: { kind: "SUBSCRIPTION", occurredAt: { gte: monthStart } }, _sum: { amount: true } }),
  ]);

  // MRR, the active count, the price and the trials all come from platformMrr: one read,
  // one rule, so a label and the amount beside it can never be counted differently
  const mrr = mr.amount;
  const individualMrr = mr.rows.filter((r) => r.type === "INDIVIDUAL" && r.state === "ACTIVE").reduce((a, r) => a + r.price, 0);
  const commissionTotal = commissions._sum.amount ?? 0;
  const stylists = salons.filter((s) => s.type === "INDIVIDUAL");
  const counts = new Map(monthBookings.map((b) => [b.salonId, { count: b._count._all, revenue: b._sum.price ?? 0 }]));
  const top = [...counts.entries()]
    .map(([id, v]) => ({ salon: salons.find((s) => s.id === id)!, ...v }))
    .filter((x) => x.salon)
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  // what the customer paid, split by method: the salon keeps the service price, Touch keeps only card commission
  const collectedCard = paidByMethod.find((r) => r.method === "CARD")?._sum.amount ?? 0;
  const collectedCash = paidByMethod.find((r) => r.method === "CASH")?._sum.amount ?? 0;
  const platformRevenue = mrr + individualMrr + commissionTotal;

  return {
    /** the canonical subscription reading: MRR, its count, trials, late and missing rows */
    mr,
    mrr,
    /** how many salon subscriptions were actually billed, and at what price */
    billedSalons: mr.activePaying,
    trialSalons: mr.trial,
    planPrice: mr.price,
    /** true when the billed rows sit on more than one price, so the card must not multiply */
    mixedPrices: mr.mixedPrices,
    individualMrr,
    commissionTotal,
    /** how many salons had at least one commission line this month */
    commissionSalons: commissionSalons.length,
    /** subscription money actually recorded this month, against the MRR above */
    subscriptionCollected: subscriptionCollected._sum.amount ?? 0,
    collectedCard,
    collectedCash,
    collectedTotal: collectedCard + collectedCash,
    platformRevenue,
    total: platformRevenue,
    stylists,
    pendingStylists: stylists.filter((s) => s.status === "PENDING").length,
    invoices,
    salons,
    top,
    commissionRows,
  };
}

export async function monthlyRevenue() {
  // Cairo's calendar months: a ledger line at 23:30 on the 31st belongs to that month in the
  // market, and the boundary must move with the offset (UTC+2 in winter, UTC+3 in summer)
  const tz = "Africa/Cairo";
  const now = cairoParts(new Date());
  // the chart covers six months; anything older was read and thrown away before
  const first = utcFromZoned(tz, now.y, now.m - 5, 1, 0, 0);
  // one grouped read: the database does the summing, and only for the window drawn
  const rows = await db.ledgerEntry.groupBy({
    by: ["kind", "occurredAt"],
    where: { occurredAt: { gte: first } },
    _sum: { amount: true },
  });
  const buckets = new Map<string, { sub: number; comm: number }>();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.y, now.m - 1 - i, 1));
    buckets.set(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`, { sub: 0, comm: 0 });
  }
  for (const r of rows) {
    const at = cairoParts(r.occurredAt);
    const key = `${at.y}-${String(at.m).padStart(2, "0")}`;
    const b = buckets.get(key);
    if (!b) continue;
    if (r.kind === "SUBSCRIPTION") b.sub += r._sum.amount ?? 0;
    else b.comm += r._sum.amount ?? 0;
  }
  return [...buckets.entries()].map(([k, v]) => ({ key: k, month: Number(k.slice(5)), ...v, total: v.sub + v.comm }));
}

export async function adminUsers() {
  // role order is SUPER_ADMIN, SALON_OWNER, CUSTOMER, so a hard cap here silently cut every customer off the page;
  // newest first, and a deactivated account never sinks out of reach at the bottom
  return db.user.findMany({ orderBy: [{ isActive: "asc" }, { createdAt: "desc" }], take: 300, include: { salon: true } });
}

/** real totals per role: the list is capped, so counting its rows undercounts whoever sorts last; a page of
 *  rows must not make the header lie either, so the counts come from the table itself */
export async function adminUserCounts() {
  const [byRole, blocked, stylists] = await Promise.all([
    db.user.groupBy({ by: ["role"], _count: { _all: true } }),
    db.user.count({ where: { isActive: false } }),
    // a freelance stylist is a SALON_OWNER row whose page is her own: the header counts
    // the roles the rows show, so the two numbers can never disagree
    db.user.count({ where: { role: "SALON_OWNER", salon: { type: "INDIVIDUAL" } } }),
  ]);
  const counts: Record<string, number> = {};
  for (const r of byRole) counts[r.role] = r._count._all;
  return { counts, blocked, stylists, salonOwners: (counts.SALON_OWNER ?? 0) - stylists };
}

export { commissionFor };
