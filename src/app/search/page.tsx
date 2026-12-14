import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { CATS, listSalons, districtsFor, customerPendingCount } from "@/lib/queries";
import { ResultRow } from "@/components/salon-card";
import { CustomerNav, Shell } from "@/components/nav";
import { SearchField } from "@/components/search-field";
import { IconBack, IconChevron, IconChevronLeft, IconClose } from "@/components/icons";
import { DistrictPicker } from "@/components/district-picker";
import { Empty } from "@/components/ui";
import { T } from "@/components/t";
import { COUNTRIES, countryOf } from "@/lib/countries";
import { segmentByKey } from "@/lib/wheel";
import { getLocale } from "@/lib/locale";
import { preferredCountry } from "@/lib/country-pref";
import { chooseMarket } from "@/lib/country-actions";

export default async function Search({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; cat?: string; sort?: string; who?: string; country?: string; seg?: string; area?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const sp = await searchParams;
  const cat = sp.cat ?? "all";
  const q = sp.q ?? "";
  const sort = sp.sort ?? "rating";
  const who = sp.who ?? "all";
  // the market on screen: the one in the URL when there is one, else the one this device picked
  const pref = await preferredCountry();
  const country = countryOf(sp.country ?? pref.code);
  const seg = segmentByKey(sp.seg);
  // the area is a filter of its own, picked from the districts this market's salons sit in
  const area = (sp.area ?? "").trim();
  const salons = await listSalons({ q, cat, sort, who, take: 24, country: country.code, seg: seg?.key, area: area || undefined });
  const districts = await districtsFor({ country: country.code, q, cat, who, seg: seg?.key });
  // the count in the header is the count under the filters, not the 24 rows we render
  const matched = area ? districts.find((d) => d.name === area)?.count ?? salons.length : districts.reduce((n, d) => n + d.count, 0) || salons.length;
  const pending = await customerPendingCount(user.id);
  const locale = await getLocale();
  const activeCat = CATS.find((c) => c.key === cat);
  // with the stylists chip on the results are people, not venues
  const noun = who === "individual" ? "كوافيرة" : "صالون";
  const activeLabel = seg ? (locale === "en" ? seg.en : seg.ar) : (locale === "en" ? activeCat?.labelEn ?? "All" : activeCat?.label ?? "الكل");

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <div className="flex items-center gap-2.5 px-[22px] pt-4">
        <Link href="/" className="flex tap44 h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card shadow-soft">
          <IconBack size={15} />
        </Link>
        <SearchField initial={q} />
      </div>

      <div className="mt-2 flex flex-wrap gap-x-1.5 gap-y-3.5 px-[22px]">
        {COUNTRIES.map((c) => (
          <form key={c.code} action={chooseMarket}>
            <input type="hidden" name="code" value={c.code} />
            <input
              type="hidden"
              name="to"
              value={`/search?${new URLSearchParams({ ...(q ? { q } : {}), ...(cat !== "all" ? { cat } : {}), ...(who !== "all" ? { who } : {}), ...(c.code !== "EG" ? { country: c.code } : {}), sort }).toString()}`}
            />
            <button
              type="submit"
              className={`flex h-[28px] shrink-0 items-center rounded-full px-2.5 text-[13px] font-extrabold ${
                c.code === country.code ? "bg-sel text-selfg" : "border border-line bg-card text-soft"
              }`}
            >
              <T ar={c.label} />
            </button>
          </form>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-1.5 gap-y-3.5 px-[22px]">
        {seg ? (
          <Link
            href={`/search?${new URLSearchParams({ ...(q ? { q } : {}), sort }).toString()}`}
            className="tap44 flex h-[33px] shrink-0 items-center gap-1.5 rounded-full bg-sel px-2.5 text-[13px] font-bold text-selfg"
          >
            {locale === "en" ? seg.en : seg.ar}
            <IconClose size={10} />
          </Link>
        ) : null}
        {CATS.map((c) => (
          <Link
            key={c.key}
            href={`/search?${new URLSearchParams({ ...(q ? { q } : {}), ...(c.key !== "all" ? { cat: c.key } : {}), sort }).toString()}`}
            className={`tap44 flex h-[33px] shrink-0 items-center rounded-full px-2.5 text-[13px] font-bold ${
              !seg && c.key === cat ? "bg-sel text-selfg" : "border border-line bg-card text-soft"
            }`}
          >
            <T ar={c.label} />
          </Link>
        ))}
      </div>

      <div className="mt-3.5 flex flex-wrap gap-x-1.5 gap-y-3.5 px-[22px]">
        {[
          { k: "all", l: "الكل" },
          { k: "salon", l: "صالونات وسبا" },
          { k: "individual", l: "كوافيرات أفراد" },
        ].map((w) => (
          <Link
            key={w.k}
            href={`/search?${new URLSearchParams({ ...(q ? { q } : {}), ...(cat !== "all" ? { cat } : {}), ...(w.k !== "all" ? { who: w.k } : {}), sort }).toString()}`}
            className={`tap44 flex h-[31px] shrink-0 items-center rounded-full px-2.5 text-[13px] font-extrabold ${
              w.k === who ? "bg-rosedeep text-rosefg" : "border border-[rgba(139,92,246,.3)] bg-card text-rosedeep"
            }`}
          >
            <T ar={w.l} />
          </Link>
        ))}
      </div>

      <div className="flex items-baseline justify-between px-[22px] pt-4 pb-2.5">
        <h3 className="text-[13px] font-bold">
          <b className="num text-rosedeep">{matched}</b>{" "}
          {seg ? (
            <>
              <T ar={noun} /> <T ar="في قسم" /> «{locale === "en" ? seg.en : seg.ar}» <T ar="في" /> {area ? <b className="font-extrabold text-ink"><T ar={area} /></b> : <T ar={country.label} />}
            </>
          ) : (
            <>
              <T ar={noun} />
              {q ? (
                <> <T ar="نتايج" /> <T ar="لـ" /> «{q}»</>
              ) : cat !== "all" && activeLabel ? (
                <> <T ar="في قسم" /> «{activeLabel}»</>
              ) : null}
              {/* the list is not cut to the customer's own district, so the header never names it */}
              <> <T ar="في" /> {area ? <b className="font-extrabold text-ink"><T ar={area} /></b> : <T ar={country.label} />}</>
            </>
          )}
        </h3>
      </div>

      <DistrictPicker
        active={area}
        items={[{ name: "", count: districts.reduce((n, d) => n + d.count, 0) }, ...districts].map((d) => ({
          name: d.name,
          count: d.count,
          on: d.name ? d.name === area : !area,
          href: `/search?${new URLSearchParams({
            ...(q ? { q } : {}),
            ...(cat !== "all" ? { cat } : {}),
            ...(who !== "all" ? { who } : {}),
            ...(country.code !== "EG" ? { country: country.code } : {}),
            ...(seg ? { seg: seg.key } : {}),
            ...(d.name ? { area: d.name } : {}),
            sort,
          }).toString()}`,
        }))}
      />

      <div className="flex gap-1.5 px-[22px] pb-3">
        {[
          { k: "rating", l: "الأعلى تقييم" },
          { k: "distance", l: "الأقرب" },
          { k: "price", l: "الأرخص" },
        ].map((s) => (
          <Link
            key={s.k}
            href={`/search?${new URLSearchParams({ ...(q ? { q } : {}), ...(cat !== "all" ? { cat } : {}), ...(who !== "all" ? { who } : {}), sort: s.k }).toString()}`}
            className={`rounded-lg px-2 py-1 text-[13px] font-extrabold ${sort === s.k ? "bg-sel text-selfg" : "bg-card text-soft"}`}
          >
            <T ar={s.l} />
          </Link>
        ))}
      </div>

      <div className="space-y-2.5 px-[22px]">
        {salons.length === 0 ? <Empty text="مفيش نتايج — جربي كلمة تانية أو صنف تاني" /> : null}
        {salons.map((s) => (
          <ResultRow key={s.id} salon={s} />
        ))}
      </div>

      {salons.length ? (
        <Link
          href={`/map?${new URLSearchParams({ ...(q ? { q } : {}), ...(cat !== "all" ? { cat } : {}), ...(who !== "all" ? { who } : {}), sort }).toString()}`}
          className="mx-[22px] mt-3 flex h-[50px] items-center justify-center gap-2 rounded-[15px] border-[1.4px] border-[rgba(139,92,246,.28)] bg-gradient-to-br from-blush2 to-card font-kufi text-[13px] font-bold text-rosedeep"
        ><T ar="شوفي الـ" /> {salons.length} <T ar="على الخريطة" /><IconChevronLeft size={14} />
        </Link>
      ) : null}

      <div className="px-[22px] pt-4">
        <div className="mb-2 flex items-center gap-1 text-[13px] font-extrabold text-soft"><T ar="بحوث شائعة في" /> <T ar={country.label} /></div>
        <div className="flex flex-wrap gap-x-1.5 gap-y-3.5">
          {country.popular.map((t) => (
            <Link key={t} href={`/search?q=${encodeURIComponent(t)}`} className="tap44 flex h-[31px] shrink-0 items-center rounded-[10px] border border-line bg-card px-2.5 text-[13px] font-bold text-soft">
              <T ar={t} />
            </Link>
          ))}
        </div>
      </div>
    </Shell>
  );
}
