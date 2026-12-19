import type { Metadata } from "next";
import { db } from "@/lib/db";
import { providerStats } from "@/lib/queries";
import { getMoney, pct } from "@/lib/money-settings";
import { getLocale } from "@/lib/locale";
import type { CardSalon } from "@/components/salon-card-faces";
import { Landing } from "./landing";

export const metadata: Metadata = {
  title: "لمسة — صالونك القريب على بعد لمسة",
  description:
    "لمسة بتجمع صالونات وسبا وكوافيرات في مصر والوطن العربي: خدمات وأسعار وعروض، حجز في ثواني، والدفع في المكان.",
};

/**
 * The card on the landing page is the app's card, drawn from a row that is really in the
 * database: the same component the salon screen uses, so the two can never drift into two
 * designs. When the database has nothing approved yet (a fresh local checkout) the page
 * still renders, with one labelled sample, instead of throwing.
 */
const SAMPLE: CardSalon = {
  id: "sample",
  name: "صالون ليلى بيوتي",
  type: "SALON",
  status: "APPROVED",
  district: "مدينة نصر",
  address: "مدينة نصر، القاهرة",
  distanceKm: 1.2,
  rating: 4.9,
  reviewCount: 128,
  openUntil: "10 م",
  currency: "EGP",
  services: [
    { id: "s1", name: "منيكير", price: 15000 },
    { id: "s2", name: "باديكير", price: 20000 },
    { id: "s3", name: "رموش", price: 35000 },
  ],
  offers: [
    { id: "o1", title: "خصم 20% على أول زيارة", subtitle: "على كل خدمات المنيكير", badge: "-20%" },
    { id: "o2", title: "منيكير + باديكير", subtitle: "بدل 400 ج.م · توفير 50 ج.م", badge: "عرض" },
  ],
};

const CARD_SELECT = {
  id: true, name: true, type: true, status: true, district: true, address: true,
  distanceKm: true, rating: true, reviewCount: true, openUntil: true, currency: true,
  servicePlace: true, avatarUrl: true, whatsapp: true, phone: true, email: true,
  website: true, instagram: true, tiktok: true, xHandle: true, facebook: true,
  services: { where: { isActive: true }, orderBy: { sortOrder: "asc" as const }, take: 3, select: { id: true, name: true, price: true } },
  offers: {
    where: { isActive: true }, orderBy: { sortOrder: "asc" as const }, take: 3,
    select: { id: true, title: true, titleEn: true, subtitle: true, subtitleEn: true, badge: true, badgeEn: true },
  },
} as const;

export default async function LandingPage() {
  const locale = await getLocale();
  const money = await getMoney();

  let providers = 0;
  let countries = 0;
  let rating = 4.8;
  let salon: CardSalon = SAMPLE;
  let samples: { name: string; area: string; from: number }[] = [];
  // the map wants every seeded provider that carries coordinates
  let pins: { slug: string; name: string; lat: number; lng: number; rating: number; area: string; country: string; price: string }[] = [];

  try {
    const [stats, agg] = await Promise.all([
      providerStats(),
      db.salon.aggregate({
        where: { status: "APPROVED", hiddenFromSearch: false, isSuspended: false, OR: [{ ownerId: null }, { owner: { isActive: true } }] },
        _avg: { rating: true },
      }),
    ]);
    providers = stats.providers;
    countries = stats.countries;
    rating = Number((agg._avg.rating ?? 4.8).toFixed(1));

    // the card wants a provider that actually has something to show: services and offers first
    const rows = await db.salon.findMany({
      where: { status: "APPROVED", hiddenFromSearch: false, isSuspended: false, OR: [{ ownerId: null }, { owner: { isActive: true } }] },
      orderBy: [{ reviewCount: "desc" }, { rating: "desc" }],
      take: 12,
      select: { ...CARD_SELECT, priceFrom: true, area: true, city: true },
    });
    const located = await db.salon.findMany({
      where: { status: "APPROVED", hiddenFromSearch: false, isSuspended: false },
      select: { slug: true, name: true, lat: true, lng: true, rating: true, district: true, area: true, country: true, priceFrom: true, currency: true },
      take: 400,
    });
    pins = located
      .filter((s) => s.lat != null && s.lng != null)
      .map((s) => ({
        slug: s.slug,
        name: s.name,
        lat: s.lat as number,
        lng: s.lng as number,
        rating: s.rating,
        area: s.area ?? s.district ?? "",
        country: s.country,
        price: `${Math.round(s.priceFrom / 100)} ${s.currency}`,
      }));

    if (rows.length) {
      const full = rows.find((r) => r.services.length > 0 && r.offers.length > 0) ?? rows[0];
      salon = full;
      samples = rows.slice(0, 3).map((r) => ({
        name: r.name,
        area: r.area || r.district || r.city || "",
        from: Math.round(r.priceFrom / 100),
      }));
    }
  } catch {
    // no database on this machine: the page still renders with the labelled sample above
  }


  return (
    <Landing
      salon={salon}
      samples={samples}
      pins={pins}
      providers={providers}
      countries={countries}
      rating={rating}
      salonPrice={Math.round(money.subscriptionSalon / 100)}
      commissionPct={pct(money.commissionSalon)}
      trialDays={money.trialDays}
    />
  );
}
