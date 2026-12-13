import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { CATS, listSalons, customerPendingCount } from "@/lib/queries";
import { CustomerNav, Shell } from "@/components/nav";
import { IconBack } from "@/components/icons";
import { Rate, Pill } from "@/components/ui";
import { formatEGP, moneyLabel, type Currency } from "@/lib/money";
import { MapView } from "@/components/map-view";
import { COUNTRIES, countryOf } from "@/lib/countries";
import { T } from "@/components/t";
import { openUntilIn } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { Price } from "@/components/l10n";

/** positions pins on the design's OpenStreetMap crop using the salon's lat/lng */
function pinPos(lat: number, lng: number) {
  const latMin = 29.93,
    latMax = 30.08,
    lngMin = 31.23,
    lngMax = 31.51;
  const x = Math.min(92, Math.max(6, ((lng - lngMin) / (lngMax - lngMin)) * 100));
  const y = Math.min(88, Math.max(8, ((latMax - lat) / (latMax - latMin)) * 100));
  return { x, y };
}

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cat?: string; sort?: string; country?: string }>;
}) {
  const locale = await getLocale();
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const sp = await searchParams;
  const country = countryOf(sp.country);
  const salons = await listSalons({ q: sp.q, cat: sp.cat, sort: sp.sort ?? "rating", take: 60, country: country.code });
  const pending = await customerPendingCount(user.id);
  const selected = salons[0];

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <div className="relative h-[58vh] min-h-[400px] w-full overflow-hidden bg-blush2">
        <MapView
          key={country.code}
          center={country.center}
          zoom={country.zoom}
          pins={salons.map((s) => ({
            slug: s.slug,
            name: s.name,
            lat: s.lat,
            lng: s.lng,
            rating: s.rating,
            area: s.area ?? s.district,
            priceLabel: moneyLabel(s.priceFrom, s.currency as Currency),
          }))}
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[600] flex items-center gap-2.5 bg-gradient-to-b from-blush via-blush/90 to-transparent px-[22px] pb-6 pt-4">
          <Link href="/search" className="pointer-events-auto flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card shadow-soft">
            <IconBack size={15} />
          </Link>
          <div className="pointer-events-auto flex-1 rounded-2xl bg-card px-3 py-2 shadow-soft">
            <div className="text-[13px] font-bold"><T ar={country.city} /></div>
            <div className="text-[13px] font-semibold text-muted">
              <span className="num">{salons.length}</span> <T ar="صالون في النطاق ده" /> · <T ar={CATS.find((c) => c.key === (sp.cat ?? "all"))?.label ?? "الكل"} />
            </div>
          </div>
        </div>
        <div className="absolute inset-x-0 top-[74px] z-[600] flex gap-1.5 overflow-x-auto px-[22px] pb-1">
          {COUNTRIES.map((c) => (
            <Link
              key={c.code}
              href={`/map?${new URLSearchParams({ ...(sp.cat && sp.cat !== "all" ? { cat: sp.cat } : {}), ...(c.code !== "EG" ? { country: c.code } : {}) }).toString()}`}
              className={`flex h-[30px] shrink-0 items-center rounded-full px-3 text-[13px] font-extrabold shadow-soft ${
                c.code === country.code ? "bg-sel text-selfg" : "bg-card text-ink2"
              }`}
            >
              <T ar={c.label} />
            </Link>
          ))}
        </div>
      </div>

      {selected ? (
        <div className="mx-[22px] -mt-6 rounded-[22px] bg-card p-3 shadow-card">
          <div className="flex gap-3">
            <div className="h-[64px] w-[64px] shrink-0 overflow-hidden rounded-xl">
              <img src={selected.coverPhoto} alt={selected.name} className="h-full w-full object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <b className="truncate text-[13px] font-bold">{selected.name}</b>
                <Rate value={selected.rating} size={10} />
                <span className="text-[13px] font-semibold text-muted">{selected.reviewCount} <T ar="تقييم" /></span>
              </div>
              <div className="mt-1 truncate text-[13px] font-semibold text-muted">
                <T ar={selected.tagline} /> · <T ar={selected.area ?? selected.district} /> · <T ar={selected.city ?? ""} />
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[13px] font-semibold text-muted">
                  <b className="num text-[13px] font-extrabold text-rosedeep"><Price p={selected.priceFrom} currency={selected.currency as Currency} /></b>
                  <Pill tone="green"><T ar="مفتوح · لحد" /> {openUntilIn(selected.openUntil, locale)}</Pill>
                  {selected.country === "EG" ? <span className="num">{selected.distanceKm} <T ar="كم" /></span> : <span>{selected.area ?? ""}</span>}
                </span>
              </div>
            </div>
          </div>
          <Link href={`/salon/${selected.slug}`} className="grad-rose mt-3 flex h-[44px] items-center justify-center rounded-xl font-kufi text-[13px] font-bold text-white"> <T ar="افتحي البطاقة" /> </Link>
        </div>
      ) : null}
    </Shell>
  );
}
