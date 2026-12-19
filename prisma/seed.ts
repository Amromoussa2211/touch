/**
 * Touch seed. Every number on the platform dashboard is computed from rows:
 * 42 subscribers × 499 = 20,958 MRR, and 5% commission lines in the ledger.
 * Anchor day: Friday 11 December 2026.
 */
import { PrismaClient, Prisma } from "@prisma/client";
import { VENUES, FILLER, CUSTOMERS, REVIEW_TEXTS, SALMA_NOTE, STYLISTS } from "./seed-data";
import { INTL } from "./seed-intl";
import { enBio, enNote, enPerson, enPlace, enReview, enSalon, enService, enSpecialty, enTagline, enTitle } from "./seed-en";
import { bookingMessage } from "../src/lib/whatsapp";
import { commissionFor } from "../src/lib/money";
import { seedShop } from "./seed-shop";
import { assignPhotos } from "./seed-photos";


/**
 * Release gate 1 + 3: this seed writes demo fixtures. It refuses to run against
 * anything that is not local Postgres unless the caller names the Touch demo
 * project and confirms the destructive step.
 */
const DB_URL = process.env.DATABASE_URL ?? "";
const IS_LOCAL = /localhost|127\.0\.0\.1/.test(DB_URL);
const EXPECTED_REF = process.env.DEMO_PROJECT_REF ?? "";
const ACTUAL_REF = (DB_URL.match(/postgres\.([a-z0-9]{16,24})/) ?? DB_URL.match(/db\.([a-z0-9]{16,24})\.supabase\.co/) ?? [])[1] ?? "";
if (!IS_LOCAL) {
  if (!EXPECTED_REF) {
    console.error("REFUSED: remote database and DEMO_PROJECT_REF is not set (gate 3).");
    process.exit(1);
  }
  if (ACTUAL_REF !== EXPECTED_REF) {
    console.error(`REFUSED: connected project ${ACTUAL_REF || "unknown"} is not the Touch demo project ${EXPECTED_REF} (gate 3).`);
    process.exit(1);
  }
  if (process.env.DEMO_SEED_CONFIRM !== "yes") {
    console.error("REFUSED: set DEMO_SEED_CONFIRM=yes to load demo fixtures (gate 1).");
    process.exit(1);
  }
}
console.log("=== TOUCH DEMO FIXTURES ===");
console.log("42 subscriptions, invoices and commissions below are SEED DATA, not real revenue.");
console.log("Target:", IS_LOCAL ? "local Postgres" : `demo project ${ACTUAL_REF}`);

const db = new PrismaClient();
const E = 100;
const egp = (n: number) => Math.round(n * E);
const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(Date.UTC(y, m - 1, d, h - 2, min));
const SUB = egp(499);

// The demo is anchored on the day it is seeded, so "today" is always today.
const NOW = new Date();
const P = { y: NOW.getFullYear(), m: NOW.getMonth() + 1, d: NOW.getDate() };
const dayOffset = (n: number, h = 12, min = 0) => new Date(Date.UTC(P.y, P.m - 1, P.d + n, h - 2, min));
const monthAt = (offset: number, day: number, h = 12, min = 0) => new Date(Date.UTC(P.y, P.m - 1 + offset, day, h - 2, min));
const MONTH_KEYS = Array.from({ length: 6 }, (_, i) => {
  const d = new Date(Date.UTC(P.y, P.m - 1 - (5 - i), 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
});

/** pick `count` prices from `prices` summing exactly `target` piasters (null if impossible) */
function solveCombo(prices: number[], count: number, target: number): number[] | null {
  const uniq = [...new Set(prices)].sort((a, b) => b - a);
  let layer = new Map<number, number[]>([[0, []]]);
  for (let i = 0; i < count; i++) {
    const next = new Map<number, number[]>();
    for (const [sum, picks] of layer) {
      for (const p of uniq) {
        const s = sum + p;
        if (s > target) continue;
        if (!next.has(s)) next.set(s, [...picks, p]);
      }
    }
    layer = next;
  }
  return layer.get(target) ?? null;
}

function bestCombo(prices: number[], target: number, minC = 6, maxC = 14) {
  for (let c = Math.round(target / 500 / E) || minC; c <= maxC; c++) {
    const r = solveCombo(prices, c, target);
    if (r) return r;
  }
  for (let c = minC; c <= maxC; c++) {
    const r = solveCombo(prices, c, target);
    if (r) return r;
  }
  return [prices[0]];
}

const SLOT_HOURS = [11, 12, 14, 16, 18, 19];


/** realistic contact channels for the card back; a missing channel simply does not render */
function contacts(slug: string, i: number) {
  const handle = slug.replace(/-/g, ".");
  // the flagship salon shows every channel; a few others are missing one on purpose
  const all = slug === "layla-beauty";
  return {
    phone: `0100000${1000 + i}`,
    email: `hello@${slug}.com`,
    website: `https://${slug}.com`,
    instagram: `@${handle}`,
    facebook: `fb.com/${handle}`,
    tiktok: !all && i % 7 === 0 ? null : `@${handle}`,
    xHandle: !all && i % 9 === 0 ? null : `@${handle}`,
    termsUrl: `https://${slug}.com/terms`,
  };
}

async function main() {
  console.log("clearing…");
  for (const t of ["ledgerEntry", "payment", "booking", "review", "offer", "staffMember", "service", "customerNote", "loyaltyCard", "invoice", "salonSubscription", "salon", "otpCode", "user"]) {
    await (db as any)[t].deleteMany();
  }

  // (people first: stylists need customers for reviews)
  // ---------- people ----------
  const amr = await db.user.create({ data: { phone: "01000000001", name: "عمرو موسى", role: "SUPER_ADMIN", district: "المعادي", clientRating: 5 } });

  // every customer in the demo has a face: a real photo for the first, portraits for the rest
  const PORTRAITS = ["/photos/salma.jpg", "/photos/team1.jpg", "/photos/team2.jpg", "/photos/team3.jpg", "/photos/makeup_face.jpg", "/photos/hair.jpg", "/photos/lashes.jpg"];
  const customerRows = await Promise.all(
    CUSTOMERS.map((c, i) =>
      db.user.create({
        data: {
          phone: c.phone, name: c.name, role: "CUSTOMER", district: "المعادي", isVip: c.vip, clientRating: c.rating,
          avatarUrl: PORTRAITS[i % PORTRAITS.length], createdAt: at(c.joined[0], c.joined[1], c.joined[2]),
        },
      }),
    ),
  );
  const salma = customerRows[0];
  const extraCustomers = await Promise.all(
    [
      { name: "دعاء سامي", phone: "01000003001" },
      { name: "سلمى رشدي", phone: "01000003002" },
      { name: "هاجر مصطفي", phone: "01000003003" },
    ].map((c, i) => db.user.create({ data: { ...c, role: "CUSTOMER", district: "المعادي", clientRating: 4.7, avatarUrl: PORTRAITS[(i + 3) % PORTRAITS.length] } })),
  );
  const allCustomers = [...customerRows, ...extraCustomers];

  // ---------- individual stylists ----------
  for (const st of STYLISTS) {
    const owner = await db.user.create({ data: { phone: st.ownerPhone, name: st.owner, role: "SALON_OWNER", district: st.district, clientRating: 4.9 } });
    const salon = await db.salon.create({
      data: {
        slug: st.slug, name: st.name, nameEn: enSalon(st.name), type: "INDIVIDUAL", status: st.status,
        tagline: st.specialties.join(" · "), taglineEn: st.specialties.map((x: string) => enSpecialty(x) ?? x).join(" · "),
        bio: st.bio, bioEn: enBio(st.bio), specialties: st.specialties, specialtiesEn: st.specialties.map((x: string) => enSpecialty(x) ?? ""), photos: st.photos, servicePlace: "CUSTOMER_PLACE", travelMin: 30,
        district: st.district, districtEn: enPlace(st.district), address: `${st.district}، القاهرة`,
        addressEn: enPlace(st.district) ? `${enPlace(st.district)}, Cairo` : null, lat: 29.95 + st.km / 100, lng: 31.26 + st.km / 100,
        distanceKm: st.km, coverPhoto: st.cover, logoLetter: st.name.slice(0, 1), galleryCount: st.photos.length,
        rating: st.rating, reviewCount: st.reviews, priceFrom: egp(Math.min(...st.services.map((x) => x.price))),
        openUntil: "9 م", whatsapp: st.whatsapp, ownerId: owner.id, hiddenFromSearch: st.status !== "APPROVED", isSuspended: false,
        rejectionReason: st.rejection ?? null,
        email: `hello@${st.slug}.com`, instagram: `@${st.slug.replace(/-/g, ".")}`, phone: st.whatsapp,
        website: null, facebook: null, tiktok: null, xHandle: null, termsUrl: `https://touch.eg/terms`,
      },
    });
    for (let i = 0; i < st.services.length; i++) {
      const sv = st.services[i];
      await db.service.create({ data: { salonId: salon.id, name: sv.name, nameEn: enService(sv.name), note: (sv as any).note ?? null, noteEn: (sv as any).note ? enNote((sv as any).note) : null, durationMin: sv.min, price: egp(sv.price), category: sv.cat as any, sortOrder: i } });
    }
    await db.staffMember.create({
      data: {
        salonId: salon.id, name: st.owner, nameEn: enPerson(st.owner), title: "كوافيرة مستقلة",
        titleEn: enTitle("كوافيرة مستقلة"), rating: st.rating || 4.8, photo: st.photos[0], sortOrder: 0,
      },
    });
    if (st.status === "APPROVED") {
      // individual stylists: subscription price is still undecided, so no subscription rows yet
      const reviews = Array.from({ length: Math.min(st.reviews, 8) }, (_, i) => ({
        salonId: salon.id, customerId: allCustomers[i % allCustomers.length].id, rating: i % 5 === 0 ? 4 : 5,
        text: REVIEW_TEXTS[i % REVIEW_TEXTS.length], textEn: enReview(REVIEW_TEXTS[i % REVIEW_TEXTS.length]),
        createdAt: monthAt(-1, 1 + i),
      }));
      if (reviews.length) await db.review.createMany({ data: reviews });
    }
    if (st.slug === "nour-freelance") {
      // a home-service booking carries the customer's address, not just the district
      const svc = await db.service.findFirst({ where: { salonId: salon.id }, orderBy: { sortOrder: "asc" } });
      if (svc) {
        const today = new Date();
        const at = (d: number, h: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + d, h, 0, 0);
        await db.booking.create({
          data: {
            salonId: salon.id, customerId: allCustomers[0].id, serviceId: svc.id, startsAt: at(0, 17),
            durationMin: svc.durationMin, price: svc.price, status: "CONFIRMED",
            whatsappText: "مساء الخير، عايزة أحجز",
            address: "١٢ شارع ٩، المعادي، الدور الرابع", addressEn: "12 Street 9, Maadi, fourth floor", addressNote: "جرس الاسم مرسوم على الباب",
          },
        });
        await db.booking.create({
          data: {
            salonId: salon.id, customerId: allCustomers[1].id, serviceId: svc.id, startsAt: at(1, 12),
            durationMin: svc.durationMin, price: svc.price, status: "PENDING",
            whatsappText: "مساء الخير، عايزة أحجز",
            address: "٧ شارع ٢١٦، دجلة المعادي، فيلا ٣", addressEn: "7 Street 216, Degla Maadi, villa 3", addressNote: "بعد الصيدلية على اليمين",
          },
        });
      }
    }
  }


  // ---------- salons ----------
  const joinMonthFor = (i: number) => (i < 26 ? 7 : i < 29 ? 8 : i < 32 ? 9 : i < 34 ? 10 : i < 36 ? 11 : 12);
  const lateIdx = new Set([5, 17, 31]);

  const venues: any[] = [
    ...VENUES.map((v, i) => ({ ...v, filler: false, idx: i })),
    ...FILLER.map((f, i) => ({
      ...f,
      logo: f.letter,
      slug: `venue-${i + 11}`,
      tagline: f.type === "SPA" ? "سبا نسائي · مساج وعناية" : "صالون نسائي · شعر ومنيكير",
      address: `${f.district}، القاهرة`,
      lat: 29.95 + i * 0.002,
      lng: 31.26 + i * 0.003,
      km: 5.5 + i * 0.2,
      gallery: 4,
      openUntil: "9 م",
      owner: `مالكة ${f.name}`,
      ownerPhone: `0100000${String(5000 + i).padStart(4, "0")}`,
      whatsapp: `20100000${String(5000 + i).padStart(4, "0")}`,
      filler: true,
      idx: 10 + i,
      services:
        f.type === "SPA"
          ? [
              { name: "مساج استرخاء", min: 60, price: 550, cat: "SPA" as const, popular: true },
              { name: "حمام مغربي", min: 90, price: 700, cat: "SPA" as const },
              { name: "فيشل", min: 60, price: 450, cat: "SPA" as const },
            ]
          : [
              { name: "منيكير جل", min: 60, price: 300, cat: "NAILS" as const, popular: true },
              { name: "قص وتصفيف", min: 45, price: 250, cat: "HAIR" as const },
              { name: "تركيب رموش", min: 90, price: 350, cat: "LASHES" as const },
            ],
      staff: [
        { name: `فريق ${f.name}`, title: f.type === "SPA" ? "معالجة" : "أخصائية", rating: f.rating, photo: "/photos/team1.jpg" },
        { name: "أخصائية ٢", title: f.type === "SPA" ? "مساج" : "شعر", rating: f.rating - 0.1, photo: "/photos/team2.jpg" },
      ],
      offers: [
        { title: "خصم 10% على أول زيارة", subtitle: "على كل الخدمات", badge: "-10%" },
        { title: "عرض الشهر", subtitle: "خدمة تانية بنص السعر", badge: "عرض" },
      ],
    })),
  ];

  // every salon shows a real team: 3-5 women, each with her own photo.
  // individual stylists stay solo (she is the whole business).
  const TEAM_NAMES = [
    "نرمين صابر", "ريهام فتحي", "دعاء مجدي", "شيماء جابر", "إيمان سليمان", "أميرة حمدي",
    "بسمة رمضان", "تالية منصور", "جميلة عادل", "حنان فؤاد", "خديجة سمير", "رحاب نبيل",
    "زينب طلعت", "سمر وجدي", "شروق عادل", "صفاء حسين", "عبير سامي", "علا سامي",
    "غادة رفعت", "فرح أنور", "كريمة سالم", "لمياء راضي", "مروة شعبان", "نهال عاطف",
    "هالة زكي", "وفاء سمير", "يسرا كامل", "آية محمود",
  ];
  const TEAM_PHOTOS = [
    "/photos/team1.jpg", "/photos/team2.jpg", "/photos/team3.jpg",
    "/photos/team4.jpg", "/photos/team5.jpg", "/photos/team6.jpg",
  ];
  const TEAM_TITLES_SALON = ["شعر", "منيكير", "رموش", "مكياج", "سكين كير"];
  const TEAM_TITLES_SPA = ["مساج", "حمام مغربي", "فيشل", "سكين كير"];
  const TZ_BY_COUNTRY: Record<string, string> = {
    EG: "Africa/Cairo", SA: "Asia/Riyadh", AE: "Asia/Dubai", CY: "Asia/Nicosia",
  };
  const rotate = <T,>(arr: T[], start: number): T[] => arr.map((_, i) => arr[(((start + i) % arr.length) + arr.length) % arr.length]);

  /** keeps the real names a venue already lists, drops the old "فريق X" placeholders, tops up to 3-5 */
  function teamFor(v: any) {
    const placeholder = /^(فريق |أخصائية )/;
    const kept = (v.staff ?? []).filter((st: any) => !placeholder.test(st.name)).map((st: any) => ({ ...st }));
    const want = v.type === "INDIVIDUAL" ? 1 : Math.max(3 + (v.idx % 3), kept.length);
    // two women in the same salon never share a face: the second copy of a photo is replaced
    const seenPhotos = new Set<string>();
    for (const st of kept) {
      if (seenPhotos.has(st.photo)) st.photo = rotate(TEAM_PHOTOS, v.idx).find((p) => !seenPhotos.has(p)) ?? st.photo;
      seenPhotos.add(st.photo);
    }
    const team: any[] = [...kept];
    const usedNames = new Set(team.map((t: any) => t.name));
    const usedPhotos = new Set(team.map((t: any) => t.photo));
    const titles = v.type === "SPA" ? TEAM_TITLES_SPA : TEAM_TITLES_SALON;
    for (const nm of rotate(TEAM_NAMES, v.idx * 3)) {
      if (team.length >= want) break;
      if (usedNames.has(nm)) continue;
      const ph = rotate(TEAM_PHOTOS, v.idx).find((p) => !usedPhotos.has(p));
      if (!ph) break;
      usedNames.add(nm);
      usedPhotos.add(ph);
      team.push({ name: nm, title: titles[team.length % titles.length], rating: Math.round((4.4 + ((v.idx + team.length) % 7) * 0.1) * 10) / 10, photo: ph });
    }
    return team;
  }

  // ---------- salons in Saudi Arabia, the UAE and Cyprus (fictional, real places) ----------
  for (const [i, v] of INTL.entries()) {
    const owner = await db.user.create({
      data: { phone: `0100000${String(4000 + i).padStart(4, "0")}`, name: `مالكة ${v.name}`, role: "SALON_OWNER", district: v.area, clientRating: 4.7 },
    });
    const salon = await db.salon.create({
      data: {
        slug: v.slug, name: v.name, nameEn: enSalon(v.name), type: v.type,
        tagline: v.type === "SPA" ? "سبا نسائي" : "صالون نسائي",
        taglineEn: v.type === "SPA" ? "Women's spa" : "Women's salon",
        district: v.area, districtEn: enPlace(v.area), area: v.area, areaEn: enPlace(v.area),
        city: v.city, cityEn: enPlace(v.city), country: v.country, currency: v.currency,
        timezone: TZ_BY_COUNTRY[v.country] ?? "Africa/Cairo",
        address: `${v.area}، ${v.city}`, addressEn: `${enPlace(v.area) ?? v.area}, ${enPlace(v.city) ?? v.city}`,
        lat: v.lat, lng: v.lng, distanceKm: 1 + i * 0.3,
        coverPhoto: v.cover, logoLetter: v.logo, galleryCount: 8, rating: v.rating, reviewCount: v.reviews,
        priceFrom: Math.min(...v.services.map((s: any) => s.price)), openUntil: "9 م",
        whatsapp: `20100000${String(6000 + i).padStart(4, "0")}`, ownerId: owner.id,
        email: `hello@${v.slug}.com`, instagram: `@${v.slug}`, termsUrl: `https://${v.slug}.com/terms`,
      },
    });
    const rows = [];
    for (let k = 0; k < v.services.length; k++) {
      const s = v.services[k];
      rows.push(await db.service.create({
        data: { salonId: salon.id, name: s.name, nameEn: enService(s.name), durationMin: s.min, price: s.price, category: s.cat, popular: !!s.popular, note: (s as any).note ?? null, noteEn: (s as any).note ? enNote((s as any).note) : null, sortOrder: k },
      }));
    }
    for (const [k, st] of teamFor({ type: v.type, idx: 40 + i, staff: [] }).entries()) {
      await db.staffMember.create({
        data: { salonId: salon.id, name: st.name, nameEn: enPerson(st.name), title: st.title, titleEn: enTitle(st.title), rating: st.rating, photo: st.photo, sortOrder: k },
      });
    }
    await db.offer.create({ data: { salonId: salon.id, title: "خصم ١٠٪ على أول زيارة", subtitle: "على كل الخدمات", badge: "-10%", sortOrder: 0 } });
  }

  type Created = { id: string; slug: string; services: { id: string; price: number }[]; staffId: string; name: string; whatsapp: string; target: number; joinMonth: number; late: boolean };
  const created: Created[] = [];

  for (const v of venues) {
    const late = lateIdx.has(v.idx);
    const owner = await db.user.create({
      data: { phone: v.ownerPhone, name: v.owner, role: "SALON_OWNER", district: v.district, clientRating: 4.8 },
    });
    const joinMonth = joinMonthFor(v.idx);
    const salon = await db.salon.create({
      data: {
        slug: v.slug, name: v.name, nameEn: enSalon(v.name), type: v.type, tagline: v.tagline, taglineEn: enTagline(v.tagline),
        district: v.district, districtEn: enPlace(v.district), address: v.address, addressEn: enPlace(v.address),
        lat: v.lat, lng: v.lng, distanceKm: v.km, coverPhoto: v.cover, logoLetter: v.logo,
        galleryCount: v.gallery, rating: v.rating, reviewCount: v.reviews, priceFrom: egp(Math.min(...v.services.map((s: any) => s.price))),
        openUntil: v.openUntil, whatsapp: v.whatsapp, ownerId: owner.id, hiddenFromSearch: late,
        ...contacts(v.slug, v.idx),
      },
    });
    const services = [];
    for (let i = 0; i < v.services.length; i++) {
      const s = v.services[i];
      services.push(
        await db.service.create({
          data: {
            salonId: salon.id, name: s.name, nameEn: enService(s.name), durationMin: s.min, price: egp(s.price),
            category: s.cat, popular: !!s.popular, note: s.note ?? null, noteEn: s.note ? enNote(s.note) : null, sortOrder: i,
          },
        }),
      );
    }
    const staff = [];
    for (const [i, st] of teamFor(v).entries()) {
      staff.push(
        await db.staffMember.create({
          data: { salonId: salon.id, name: st.name, nameEn: enPerson(st.name), title: st.title, titleEn: enTitle(st.title), rating: st.rating, photo: st.photo, sortOrder: i },
        }),
      );
    }
    for (let i = 0; i < v.offers.length; i++) {
      const o = v.offers[i];
      await db.offer.create({ data: { salonId: salon.id, title: o.title, subtitle: o.subtitle, badge: o.badge, sortOrder: i } });
    }
    // reviews
    const reviews = Array.from({ length: v.reviews }, (_, i) => {
      const r = i % 7 === 0 ? 4 : i % 13 === 0 ? 3 : 5;
      return {
        salonId: salon.id,
        customerId: allCustomers[i % allCustomers.length].id,
        rating: r,
        text: REVIEW_TEXTS[i % REVIEW_TEXTS.length],
        textEn: enReview(REVIEW_TEXTS[i % REVIEW_TEXTS.length]),
        createdAt: at(2026, 1 + (i % 11), 1 + (i % 27)),
      };
    });
    await db.review.createMany({ data: reviews });

    await db.salonSubscription.create({
      data: { salonId: salon.id, status: late ? "LATE" : "ACTIVE", startedAt: at(2026, joinMonth, 1), renewsAt: at(2027, 1, 1), method: "فودافون كاش" },
    });

    // invoices Jul..Dec (+ Jan 2027 pending)
    for (let m = joinMonth; m <= 12; m++) {
      const isCurrent = m === 12;
      const off = m - 12;
      const status = isCurrent && late ? "PENDING" : m === 11 && v.idx % 9 === 4 ? "PAID_LATE" : "PAID";
      const due = monthAt(off, 1);
      const tag = `${due.getUTCFullYear()}-${String(due.getUTCMonth() + 1).padStart(2, "0")}`;
      const inv = await db.invoice.create({
        data: {
          salonId: salon.id,
          number: `INV-${tag}-${String(v.idx + 1).padStart(2, "0")}`,
          period: tag, amount: SUB, status, dueDate: due,
          paidAt: status === "PAID" ? monthAt(off, 1, 13) : status === "PAID_LATE" ? monthAt(off, 5, 11) : null,
          method: status === "PAID_LATE" ? "كارت" : status === "PAID" ? "فودافون كاش" : null,
        },
      });
      if (status !== "PENDING") {
        await db.ledgerEntry.create({
          data: { salonId: salon.id, kind: "SUBSCRIPTION", amount: SUB, invoiceId: inv.id, description: `اشتراك ${tag} · ${inv.number}`, occurredAt: monthAt(off, 1, 13) },
        });
      }
    }
    await db.invoice.create({
      data: { salonId: salon.id, number: `INV-NEXT-${String(v.idx + 1).padStart(2, "0")}`, period: "next", amount: SUB, status: "PENDING", dueDate: monthAt(1, 1) },
    });

    const isLayla = v.slug === "layla-beauty";
    created.push({
      id: salon.id, slug: v.slug, services: services.map((s) => ({ id: s.id, price: s.price })),
      staffId: staff[0].id, name: v.name, whatsapp: v.whatsapp,
      target: isLayla ? egp(8450) : egp(4400), joinMonth, late,
    });
  }

  // one filler salon carries the extra 150 so December totals exactly 189,000
  created[created.length - 1].target = egp(4550);

  const layla = created[0];
  const others = created.slice(1);
  const pickSvc = (salon: Created, price: number) => salon.services.find((s) => s.price === price) ?? salon.services[0];

  // ---------- fixed today / tomorrow at ليلى ----------
  const byName = (n: string) => allCustomers.find((c) => c.name === n)!;
  const fixed = [
    { c: byName("نسرين عبد الله"), h: 11, min: 0, price: egp(350), status: "CONFIRMED" as const, pay: "CASH" as const, day: 11 },
    { c: salma, h: 12, min: 30, price: egp(350), status: "PENDING" as const, pay: null, day: 11 },
    { c: byName("هبة عبد الرحمن"), h: 13, min: 30, price: egp(400), status: "CONFIRMED" as const, pay: null, day: 11 },
    { c: byName("مريم طارق"), h: 17, min: 0, price: egp(300), status: "CONFIRMED" as const, pay: null, day: 11 },
    { c: byName("ياسمين فؤاد"), h: 19, min: 15, price: egp(250), status: "CONFIRMED" as const, pay: "CARD" as const, day: 11 },
    { c: byName("رنا خالد"), h: 12, min: 0, price: egp(250), status: "CONFIRMED" as const, pay: null, day: 12 },
    { c: byName("دعاء سامي"), h: 16, min: 30, price: egp(150), status: "CONFIRMED" as const, pay: null, day: 12 },
  ];
  for (const f of fixed) {
    const svc = pickSvc(layla, f.price);
    const startsAt = dayOffset(f.day === 11 ? 0 : 1, f.h, f.min);
    const b = await db.booking.create({
      data: {
        salonId: layla.id, customerId: f.c.id, serviceId: svc.id, staffId: layla.staffId, startsAt,
        durationMin: 60, price: f.price, status: f.status,
        paymentMethod: f.pay, paidAt: f.pay ? startsAt : null,
        whatsappText: bookingMessage({ customerName: f.c.name, serviceName: "الخدمة", startsAt, durationMin: 60, price: f.price }),
        createdAt: new Date(startsAt.getTime() - 3600_000),
      },
    });
    if (f.pay) await db.payment.create({ data: { bookingId: b.id, amount: f.price, method: f.pay, receiptSent: true, createdAt: startsAt } });
    if (f.pay === "CARD") {
      await db.ledgerEntry.create({
        data: { salonId: layla.id, kind: "COMMISSION", amount: commissionFor(f.price), bookingId: b.id, description: "عمولة 5% (كارت) · حجز 350 ج.م", occurredAt: startsAt },
      });
    }
  }

  // two unpaid visits for the demo customer, so the video can earn the last stamp and then spend the reward
  for (const [day, hour] of [[1, 13], [1, 15]] as const) {
    const svc = pickSvc(layla, egp(350));
    const at2 = dayOffset(day, hour, 0);
    await db.booking.create({
      data: {
        salonId: layla.id, customerId: salma.id, serviceId: svc.id, staffId: layla.staffId,
        startsAt: at2, durationMin: 60, price: egp(350), status: "CONFIRMED",
        whatsappText: bookingMessage({ customerName: "سلمى حسن", serviceName: "قص وتصفيف", startsAt: at2, durationMin: 60, price: egp(350) }),
        createdAt: new Date(at2.getTime() - 7200_000),
      },
    });
  }

  // a request nobody answered yesterday — it shows up as "فات ميعاده"
  const missedAt = dayOffset(-1, 14, 0);
  await db.booking.create({
    data: {
      salonId: layla.id, customerId: byName("دينا سمير").id, serviceId: pickSvc(layla, egp(300)).id, staffId: layla.staffId,
      startsAt: missedAt, durationMin: 45, price: egp(300), status: "PENDING",
      whatsappText: bookingMessage({ customerName: "دينا سمير", serviceName: "قص وتصفيف", startsAt: missedAt, durationMin: 45, price: egp(300) }),
      createdAt: new Date(missedAt.getTime() - 86400000),
    },
  });

  // ---------- سلمى's visit history at ليلى: 12 visits, 4,200 EGP ----------
  const history = [
    { m: 11, d: 12, price: egp(250), pay: "CASH" as const },
    { m: 10, d: 28, price: egp(350), pay: "CARD" as const },
    { m: 10, d: 15, price: egp(400), pay: "CASH" as const },
    { m: 10, d: 2, price: egp(300), pay: "CASH" as const },
    { m: 9, d: 18, price: egp(550), pay: "CASH" as const },
    { m: 9, d: 4, price: egp(400), pay: "CARD" as const },
    { m: 8, d: 21, price: egp(350), pay: "CASH" as const },
    { m: 8, d: 6, price: egp(350), pay: "CASH" as const },
    { m: 7, d: 19, price: egp(350), pay: "CARD" as const },
    { m: 6, d: 30, price: egp(300), pay: "CASH" as const },
    { m: 5, d: 14, price: egp(250), pay: "CASH" as const },
    { m: 4, d: 9, price: egp(350), pay: "CASH" as const },
  ];
  for (const h of history) {
    const svc = pickSvc(layla, h.price);
    const startsAt = monthAt(h.m - 12, h.d, 13, 0);
    const b = await db.booking.create({
      data: {
        salonId: layla.id, customerId: salma.id, serviceId: svc.id, staffId: layla.staffId, startsAt,
        durationMin: 60, price: h.price, status: "COMPLETED", paymentMethod: h.pay, paidAt: startsAt,
        whatsappText: "", createdAt: new Date(startsAt.getTime() - 7200_000),
      },
    });
    await db.payment.create({ data: { bookingId: b.id, amount: h.price, method: h.pay, receiptSent: true, createdAt: startsAt } });
  }
  await db.loyaltyCard.create({ data: { salonId: layla.id, customerId: salma.id, stamps: 9, total: 10, lastStampAt: at(2026, 12, 5, 14) } });
  // an earlier reward she already used, so the customer file shows the history
  await db.loyaltyRedemption.create({
    data: { salonId: layla.id, customerId: salma.id, rewardType: "FREE_SERVICE", stamps: 10, note: "منيكير كلاسيك", createdAt: at(2026, 9, 14, 13) },
  });
  await db.customerNote.create({ data: { salonId: layla.id, customerId: salma.id, text: SALMA_NOTE } });

  // ---------- the rest of the book (all 10 named customers at ليلى) ----------
  for (const c of customerRows.slice(1)) {
    const cfg = CUSTOMERS.find((x) => x.phone === c.phone)!;
    for (let i = 0; i < cfg.visits; i++) {
      const price = layla.services[i % layla.services.length].price;
      const startsAt = monthAt(-1 - (i % 6), 2 + ((i * 3) % 25), 13, 0);
      const b = await db.booking.create({
        data: {
          salonId: layla.id, customerId: c.id, serviceId: layla.services[i % layla.services.length].id, staffId: layla.staffId,
          startsAt, durationMin: 60, price, status: "COMPLETED", paymentMethod: i % 2 ? "CARD" : "CASH", paidAt: startsAt,
          whatsappText: "", createdAt: new Date(startsAt.getTime() - 7200_000),
        },
      });
      await db.payment.create({ data: { bookingId: b.id, amount: price, method: i % 2 ? "CARD" : "CASH", receiptSent: true, createdAt: startsAt } });
    }
    if (cfg.vip) await db.loyaltyCard.create({ data: { salonId: layla.id, customerId: c.id, stamps: 3 + (cfg.visits % 7), total: 10, lastStampAt: at(2026, 12, 6) } });
  }

  // ---------- monthly bookings + 5% commission lines ----------
  let decTotal = egp(1300); // today's four confirmed at ليلى
  const commissionRows: Prisma.LedgerEntryCreateManyInput[] = [];

  for (const salon of created) {
    for (let m = salon.joinMonth; m <= 12; m++) {
      const isDec = m === 12;
      const off = m - 12;
      const target = isDec ? salon.target - (salon.slug === "layla-beauty" ? egp(1300) : 0) : egp(4400);
      const prices = [...new Set(salon.services.map((s) => s.price))];
      const picks =
        (salon.slug === "layla-beauty" && isDec ? solveCombo(prices, 38, target) : null) ?? bestCombo(prices, target);
      let sum = 0;
      for (let i = 0; i < picks.length; i++) {
        const price = picks[i];
        sum += price;
        const svc = pickSvc(salon, price);
        const day = m === 12 ? 1 + (i % 10) : 1 + ((i * 3) % 27);
        const startsAt = monthAt(off, day, SLOT_HOURS[i % SLOT_HOURS.length], i % 2 ? 30 : 0);
        const cust = allCustomers[(i + salon.slug.length) % allCustomers.length];
        const b = await db.booking.create({
          data: {
            salonId: salon.id, customerId: cust.id, serviceId: svc.id, staffId: salon.staffId, startsAt,
            durationMin: 60, price, status: "COMPLETED", paymentMethod: i % 3 ? "CASH" : "CARD", paidAt: startsAt,
            whatsappText: "", createdAt: new Date(startsAt.getTime() - 7200_000),
          },
        });
        await db.payment.create({ data: { bookingId: b.id, amount: price, method: i % 3 ? "CASH" : "CARD", receiptSent: true, createdAt: startsAt } });
        // cash pays no commission; only card payments leave a commission line
        if (i % 3 === 0) {
          commissionRows.push({
            salonId: salon.id, kind: "COMMISSION", amount: commissionFor(price), bookingId: b.id,
            description: `عمولة 5% (كارت) · حجز ${svc.price / E} ج.م`, occurredAt: startsAt,
          });
        }
        if (isDec) decTotal += price;
      }
    }
  }
  await db.ledgerEntry.createMany({ data: commissionRows });

  // ---------- a live pending request for نيل سبا too ----------
  const nile = created[3];
  const pendingAt = dayOffset(0, 14, 30);
  await db.booking.create({
    data: {
      salonId: nile.id, customerId: allCustomers[1].id, serviceId: nile.services[0].id, staffId: nile.staffId,
      startsAt: pendingAt, durationMin: 60, price: nile.services[0].price, status: "PENDING",
      whatsappText: bookingMessage({ customerName: allCustomers[1].name, serviceName: "مساج استرخاء سويدي", startsAt: pendingAt, durationMin: 60, price: nile.services[0].price }),
      createdAt: new Date(Date.now() - 4 * 60000),
    },
  });

  // any salon that shows a phone shows a fake local one, derived from its fake
  // WhatsApp number, so no real-looking international number can surface
  let phoneIndex = 0;
  for (const s of await db.salon.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true } })) {
    await db.salon.update({ where: { id: s.id }, data: { phone: `0100000${String(8000 + phoneIndex++).padStart(4, "0")}` } });
  }

  await seedShop(db);
  console.log("photos", JSON.stringify(await assignPhotos(db)));

  const subs = await db.salonSubscription.count();
  const mrr = (await db.salonSubscription.aggregate({ _sum: { price: true } }))._sum.price ?? 0;
  const comm = (await db.ledgerEntry.aggregate({ where: { kind: "COMMISSION", occurredAt: { gte: at(2026, 12, 1) } }, _sum: { amount: true } }))._sum.amount ?? 0;
  console.log(`salons=${created.length} subs=${subs} MRR=${mrr / E} decBookings=${decTotal / E} commissions=${comm / E} total=${(mrr + comm) / E}`);
  console.log(`users=${await db.user.count()} bookings=${await db.booking.count()} reviews=${await db.review.count()} ledger=${await db.ledgerEntry.count()}`);
  console.log(`amr=${amr.id} salma=${salma.id} layla=${layla.id}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
