import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/session";
import { ownerSalon } from "@/lib/queries";
import { db } from "@/lib/db";
import { T } from "@/components/t";
import { Pill } from "@/components/ui";
import { OfferRowActions } from "@/components/offer-form";
import { IconBack } from "@/components/icons";
import { getLocale } from "@/lib/locale";

export const dynamic = "force-dynamic";

export default async function OwnerOffers({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const locale = await getLocale();
  const sp = await searchParams;
  const user = await requireOwner();
  const salon = await ownerSalon(user.id);
  if (!salon) redirect("/welcome");
  const offers = await db.offer.findMany({ where: { salonId: salon.id }, orderBy: [{ sortOrder: "asc" }] });
  const live = offers.filter((o) => o.isActive).length;

  return (
    <>
      <div className="px-[22px] pt-5">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="font-kufi text-[19px] font-bold"><T ar="العروض" /></h1>
            <div className="num mt-1 text-[13px] font-semibold text-muted">
              {offers.length} <T ar="عرض ·" /> {live} <T ar="ظاهر للعميلات" />
            </div>
          </div>
          <Link href="/owner/offers/new" className="flex h-[36px] items-center gap-1 rounded-xl grad-rose px-3 text-[13px] font-bold text-white">
            <span className="text-[15px] leading-none">+</span> <T ar="عرض" />
          </Link>
        </div>
        {sp.saved ? (
          <div className="mt-3 rounded-xl bg-oksoft px-3 py-2 text-[13px] font-bold text-ok"><T ar="العرض اتحفظ ✓" /></div>
        ) : null}
      </div>

      {offers.length === 0 ? (
        <div className="mx-[22px] mt-4 rounded-2xl bg-card p-4 text-center shadow-soft">
          <div className="text-[14px] font-bold"><T ar="لسه مفيش عروض" /></div>
          <div className="mt-1 text-[13px] font-semibold text-muted"><T ar="ضيفي أول عرض ويظهر في صفحتك وفي البطاقة." /></div>
        </div>
      ) : (
        <div className="mt-3 space-y-1.5 px-[22px]">
          {offers.map((o) => (
            <div key={o.id} className="rounded-2xl bg-card p-2.5 shadow-soft">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13px] leading-tight font-bold">{locale === "en" && o.titleEn ? o.titleEn : <T ar={o.title} />}</span>
                    {o.badge ? <span className="shrink-0 rounded bg-blush px-1.5 py-0.5 text-[13px] font-extrabold text-rosedeep">{locale === "en" && o.badgeEn ? o.badgeEn : <T ar={o.badge} />}</span> : null}
                    {!o.isActive ? <Pill tone="grey"><T ar="مخفي" /></Pill> : null}
                  </div>
                  <div className="truncate text-[13px] font-semibold text-muted">{locale === "en" && o.subtitleEn ? o.subtitleEn : <T ar={o.subtitle} />}</div>
                </div>
                <OfferRowActions id={o.id} isActive={o.isActive} />
              </div>
              <div className="mt-1.5 flex justify-end">
                <Link href={`/owner/offers/${o.id}`} className="flex h-[26px] items-center rounded-lg bg-blush px-2 text-[13px] font-bold text-rosedeep">
                  <T ar="تعديل" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mx-[22px] mt-4 rounded-2xl bg-card p-3 shadow-soft">
        <Link href="/owner/card" className="flex items-center gap-2 text-[13px] font-bold text-rosedeep">
          <IconBack size={12} /> <T ar="رجوع لبطاقة الصالون" />
        </Link>
      </div>
    </>
  );
}
