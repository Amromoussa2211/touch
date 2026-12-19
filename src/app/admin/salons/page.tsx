import Link from "next/link";
import { db } from "@/lib/db";
import { setSalonSuspended, toggleSalonVisibility } from "@/lib/admin-actions";
import { formatEGP } from "@/lib/money";
import { shortDate } from "@/lib/format";
import { T } from "@/components/t";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { Price, ShortDate } from "@/components/l10n";
import { subState } from "@/lib/subscription";
import { getMoney } from "@/lib/money-settings";

const SUB: Record<string, { l: string; c: string }> = {
  ACTIVE: { l: "نشط", c: "bg-okdeep/30 text-okon" },
  LATE: { l: "متأخر", c: "bg-[#7A5B2A]/40 text-warnon" },
  SUSPENDED: { l: "موقوف", c: "bg-dangerdeep/40 text-dangeron" },
  CANCELLED: { l: "ملغي", c: "bg-white/10 text-white/50" },
  TRIAL: { l: "تجربة", c: "bg-okdeep/20 text-okon" },
  NONE: { l: "من غير اشتراك", c: "bg-white/10 text-white/60" },
};

export default async function AdminSalons({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const locale = await getLocale();
  const sp = await searchParams;
  const salons = await db.salon.findMany({
    include: { subscription: true, owner: true, _count: { select: { bookings: true, services: true } } },
    orderBy: [{ isSuspended: "desc" }, { hiddenFromSearch: "desc" }, { rating: "desc" }],
  });
  const money = await getMoney();
  const stateOf = (s: (typeof salons)[number]) => subState(s.subscription, money.trialDays);
  const active = salons.filter((s) => stateOf(s) === "ACTIVE").length;
  const trial = salons.filter((s) => stateOf(s) === "TRIAL").length;
  const late = salons.filter((s) => stateOf(s) === "LATE").length;
  const suspended = salons.filter((s) => s.isSuspended).length;

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <div className="flex items-center justify-between">
          <h1 className="font-kufi text-[19px] font-bold"><T ar="الصالونات والمشتركين" /></h1>
          <Link href="/admin/salons/new" className="rounded-xl grad-rose px-3 py-2 text-[13px] font-bold text-white">
            + <T ar="صالون جديد" />
          </Link>
        </div>
        <div className="num mt-1 text-[13px] font-semibold text-white/45">
          {salons.length} <T ar="على المنصة ·" /> {active} <T ar="نشط ·" /> {trial} <T ar="تجربة ·" /> {late} <T ar="متأخر ·" /> {suspended} <T ar="موقوف" /></div>
        <Link href="/admin/subscriptions" className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-bold text-white/60">
          <T ar="الاشتراكات ومين متأخر" /> <span aria-hidden>›</span>
        </Link>
      </div>

      {sp.done === "suspended" ? (
        <div className="mx-5 mt-2 rounded-xl bg-[#3A2A16]/70 p-2.5 text-[13px] font-bold text-warnon"><T ar="تم إيقاف الصالون مؤقتاً — اختفى من البحث ومش بياخد حجوزات" /></div>
      ) : null}
      {sp.done === "resumed" ? (
        <div className="mx-5 mt-2 rounded-xl bg-[#1F3A2A] p-2.5 text-[13px] font-bold text-[#7FD8A0]"><T ar="تم رجوع الصالون للعمل ✓" /></div>
      ) : null}

      <div className="mt-3 space-y-1.5 px-[22px]">
        {salons.map((s) => {
          const status = stateOf(s);
          return (
            <div key={s.id} className="rounded-xl bg-white/[.07] p-2.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 font-kufi text-[13px] font-bold">
                  {pick(locale, s.name, s.nameEn).trim().slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[13px] font-bold">{pick(locale, s.name, s.nameEn)}</span>
                    <span className={`shrink-0 rounded px-1 py-0.5 text-[13px] font-extrabold ${SUB[status].c}`}><T ar={SUB[status].l} /></span>
                    {s.status === "PENDING" ? (
                      <span className="shrink-0 rounded bg-[#7A5B2A]/50 px-1 py-0.5 text-[13px] font-extrabold text-warnon"><T ar="بانتظار الموافقة" /></span>
                    ) : null}
                    {s.hiddenFromSearch && !s.isSuspended ? (
                      <span className="shrink-0 rounded bg-white/10 px-1 py-0.5 text-[13px] font-extrabold text-white/60"><T ar="مخفي" /></span>
                    ) : null}
                  </div>
                  <div className="truncate text-[13px] font-semibold text-white/45">
                    {s.district} · {s.owner?.name ?? <T ar="بدون مالكة" />} · {s._count.services} <T ar="خدمات" /></div>
                </div>
                <div className="shrink-0 text-left">
                  <div className="num text-[13px] font-extrabold">
                    {s.type === "INDIVIDUAL" || !s.subscription ? <T ar="من غير اشتراك" /> : <Price p={s.subscription.price} />}
                  </div>
                  <div className="num text-[13px] font-semibold text-white/40">
                    {s.subscription ? <ShortDate at={s.subscription.renewsAt} /> : "—"}
                    {status === "LATE" && s.subscription ? (
                      <>
                        {" · "}
                        <span className="text-warnon">
                          {Math.max(1, Math.ceil((Date.now() - s.subscription.renewsAt.getTime()) / 86400000))} <T ar="يوم متأخر" />
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between gap-1.5">
                <span className="num text-[13px] font-semibold text-white/40">
                  {s._count.bookings} <T ar="حجز ·" /> {s.rating.toFixed(1)} ★
                </span>
              </div>
              {/* real tap targets: these used to be 18px tall, which is untappable on a phone */}
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                <Link
                  href={`/admin/salons/${s.id}`}
                  className="tap44 flex h-[40px] items-center justify-center rounded-xl bg-white/15 text-[13px] font-bold text-white"
                >
                  <T ar="تعديل" />
                </Link>
                <form action={toggleSalonVisibility}>
                  <input type="hidden" name="id" value={s.id} />
                  <button className="tap44 flex h-[40px] w-full items-center justify-center rounded-xl bg-white/10 text-[13px] font-bold text-white/75">
                    {s.hiddenFromSearch ? <T ar="إظهار" /> : <T ar="إخفاء" />}
                  </button>
                </form>
                <form action={setSalonSuspended}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="suspend" value={s.isSuspended ? "0" : "1"} />
                  <button
                    className={`tap44 flex h-[40px] w-full items-center justify-center rounded-xl text-[13px] font-bold ${
                      s.isSuspended ? "bg-okdeep/40 text-okon" : "bg-dangerdeep/40 text-dangeron"
                    }`}
                  >
                    {s.isSuspended ? <T ar="رجّعيه" /> : <T ar="إيقاف" />}
                  </button>
                </form>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mx-[22px] mt-3 rounded-xl bg-white/[.05] p-2.5 text-[13px] font-semibold leading-relaxed text-white/45"> <T ar="الإيقاف المؤقت بيشيل البطاقة من البحث ويمنع أي حجز جديد، وبيرجّع اشتراك الصالون لحالة «موقوف». الإخفاء التلقائي بيحصل لوحده لو الاشتراك اتأخر أكتر من 7 أيام." /> </div>
      <div className="mx-[22px] mt-2">
        <Link href="/admin/invoices" className="text-[13px] font-bold text-white/60"><T ar="الفواتير والاشتراكات ›" /></Link>
      </div>
    </div>
  );
}
