import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/session";
import { ownerSalon } from "@/lib/queries";
import { ServiceEditor } from "./service-editor";
import { Pill, Rate } from "@/components/ui";
import { formatEGP } from "@/lib/money";
import { IconStar } from "@/components/icons";
import { T } from "@/components/t";
import { getLocale } from "@/lib/locale";
import { Price } from "@/components/l10n";

export default async function OwnerCardPage({ searchParams }: { searchParams: Promise<{ saved?: string; deleted?: string; error?: string }> }) {
  const sp = await searchParams;
  const locale = await getLocale();
  const user = await requireOwner();
  const salon = await ownerSalon(user.id);
  if (!salon) redirect("/welcome");

  return (
    <div className="pb-6">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="البطاقة" /></h1>
        <div className="mt-1 text-[13px] font-semibold text-muted"><T ar="الوجه اللي بيشوفه العميل في نتايج البحث" /></div>
      </div>

      {sp.saved ? <div className="mx-5 mt-2 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok"><T ar="تم الحفظ ✓ — البطاقة بتتحدث عند العميلات فوراً" /></div> : null}
      {sp.deleted ? <div className="mx-5 mt-2 rounded-xl bg-neutralsoft p-2.5 text-[13px] font-bold text-soft"><T ar="تم حذف الخدمة" /></div> : null}
      {sp.error === "inuse" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"> <T ar="الخدمة دي عليها حجوزات قديمة، فمينفعش تتحذف — استخدمي «إخفاء» بدلها" /> </div>
      ) : null}
      {sp.error === "service" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="راجعي الاسم (٣ حروف) والمدة (١٠–٤٨٠ دقيقة) والسعر" /></div>
      ) : null}

      <Link href="/owner/offers" className="mx-[22px] mt-3 flex items-center justify-between rounded-2xl bg-card p-3 shadow-soft">
        <span className="text-[13px] font-bold"><T ar="عروضك · ضيفي وعدّلي" /></span>
        <span className="num rounded-full bg-blush px-2 py-0.5 text-[13px] font-extrabold text-rosedeep">{salon.offers.length}</span>
      </Link>

      <div className="mx-[22px] mt-3 overflow-hidden rounded-[22px] bg-card shadow-card">
        <div className="relative h-[104px]">
          <img src={salon.coverPhoto} alt={salon.name} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[rgba(58,34,41,.6)] to-transparent" />
        </div>
        <div className="relative px-3.5 pb-3">
          <div className="absolute -top-[23px] right-3.5 flex h-[46px] w-[46px] items-center justify-center rounded-[15px] bg-card p-[3px] shadow-soft">
            <i className="flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br from-rosesoft to-rosedeep font-kufi text-[15px] font-bold not-italic text-white">
              {salon.logoLetter}
            </i>
          </div>
          <div className="flex items-start justify-between gap-3 pr-[58px] pt-2.5">
            <div className="min-w-0">
              <h3 className="text-[13.5px] font-bold">{locale === "en" && salon.nameEn ? salon.nameEn : salon.name}</h3>
              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5 text-[13px] font-semibold text-muted">
                <Rate value={salon.rating} size={9} />
                <span className="num">{salon.reviewCount} <T ar="مراجعة" /></span>
                <span className="num">· {salon.services.length} <T ar="خدمات" /></span>
              </div>
            </div>
            <div className="shrink-0 text-left">
              <b className="num block text-[13px] font-extrabold text-rosedeep">{locale === "en" ? "from " : "من "}<Price p={salon.priceFrom} /></b>
              <span className="text-[13px] font-semibold text-muted">{locale === "en" && salon.districtEn ? salon.districtEn : salon.district}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-baseline justify-between px-[22px]">
        <h3 className="text-[13px] font-bold"><T ar="الخدمات والأسعار" /></h3>
        <span className="num text-[13px] font-bold text-muted">{salon.services.filter((s) => s.isActive).length} <T ar="ظاهرة" /></span>
      </div>
      <div className="mx-[22px] mt-2">
        <ServiceEditor
          sage={salon.type === "SPA"}
          services={salon.services.map((s) => ({
            id: s.id, name: s.name, nameEn: s.nameEn, note: s.note, noteEn: s.noteEn, durationMin: s.durationMin, price: s.price,
            category: s.category, popular: s.popular, isActive: s.isActive,
          }))}
        />
      </div>

      <div className="mt-4 flex items-baseline justify-between px-[22px]">
        <h3 className="text-[13px] font-bold"><T ar="العروض" /></h3>
        <span className="num text-[13px] font-bold text-muted">{salon.offers.length} <T ar="عروض" /></span>
      </div>
      <div className="mt-2 space-y-1.5 px-[22px]">
        {salon.offers.map((o) => (
          <div key={o.id} className="flex items-center justify-between rounded-xl bg-card px-3 py-2 shadow-soft">
            <div className="min-w-0">
              <div className="truncate text-[13px] font-bold">{locale === "en" && o.titleEn ? o.titleEn : o.title}</div>
              <div className="truncate text-[13px] font-semibold text-muted">{locale === "en" && o.subtitleEn ? o.subtitleEn : <T ar={o.subtitle} />}</div>
            </div>
            <span className="shrink-0 rounded-md bg-blush px-1.5 py-0.5 text-[13px] font-extrabold text-rosedeep">{locale === "en" && o.badgeEn ? o.badgeEn : o.badge}</span>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-baseline justify-between px-[22px]">
        <h3 className="text-[13px] font-bold"><T ar="الفريق" /></h3>
        <span className="num text-[13px] font-bold text-muted">{salon.staff.length} <T ar="عضوات" /></span>
      </div>
      <div className="mt-2 space-y-1.5 px-[22px]">
        {salon.staff.map((st) => (
          <div key={st.id} className="flex items-center gap-2.5 rounded-xl bg-card p-2 shadow-soft">
            <div className="h-9 w-9 overflow-hidden rounded-lg bg-blush">
              <img src={st.photo ?? "/photos/team1.jpg"} alt={st.name} className="h-full w-full object-cover" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-bold">{locale === "en" && st.nameEn ? st.nameEn : st.name}</div>
              <div className="truncate text-[13px] font-semibold text-muted">{locale === "en" && st.titleEn ? st.titleEn : st.title}</div>
            </div>
            <span className="num flex items-center gap-0.5 text-[13px] font-extrabold">
              <IconStar size={8} className="text-warn" />
              {st.rating.toFixed(1)}
            </span>
          </div>
        ))}
      </div>

      <div className="mx-[22px] mt-3 rounded-xl bg-blush2 p-2.5 text-[13px] font-semibold leading-relaxed text-soft"> <T ar="أي تعديل هنا بيظهر عند العميلات على طول، وسعر «من كام» في نتايج البحث بيتحدث لوحده على أرخص خدمة ظاهرة. الخدمة اللي عليها حجوزات قديمة بتتخفي مش بتتحذف، عشان تاريخ العميلات يفضل سليم." /> </div>
    </div>
  );
}
