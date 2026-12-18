import Link from "next/link";
import { db } from "@/lib/db";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import { getLocale } from "@/lib/locale";
import { periodLabel, periodOf, platformMoney, recentPeriods } from "@/lib/money-ledger";
import { recordSalonTransfer } from "@/lib/admin-actions";

export const dynamic = "force-dynamic";

/**
 * The platform's money for one month, with the source of every pound kept apart.
 *
 * Shop sales are here, not in a separate screen: what was collected, what is still
 * with the courier, and what was cancelled are three different numbers, and the
 * settlement below says what each salon is owed and what has been transferred.
 * Nothing on this page moves money: recording a transfer only records it.
 */
export default async function AdminMoney({ searchParams }: { searchParams: Promise<{ period?: string; done?: string; error?: string }> }) {
  const locale = await getLocale();
  const en = locale === "en";
  const sp = await searchParams;
  const period = /^\d{4}-\d{2}$/.test(sp.period ?? "") ? sp.period! : periodOf();
  const money = await platformMoney(period);
  const months = recentPeriods(6);
  const lastTransfer = sp.done === "transfer" ? await db.salonTransfer.findFirst({ orderBy: { recordedAt: "desc" } }) : null;

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5 md:px-0">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="فلوس المنصة" /></h1>
        <div className="mt-1 text-[13px] font-semibold text-white/45">
          <T ar="شهر" /> <span className="num">{periodLabel(period)}</span> · <T ar="من الحجوزات والمتجر والاشتراكات" />
        </div>
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {months.map((m) => (
            <Link key={m} href={`/admin/money?period=${m}`} className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold ${m === period ? "bg-white/15 text-white" : "bg-white/[.06] text-white/50"}`}>
              {periodLabel(m)}
            </Link>
          ))}
        </div>
      </div>

      {lastTransfer ? (
        <div className="mx-[22px] mt-2 rounded-xl bg-white/[.08] px-3 py-2 text-[12px] font-semibold text-white/70">
          <T ar="اتسجل تحويل" /> · <span className="num"><Price p={lastTransfer.amount} /></span> · <Link href={`/transfer/${lastTransfer.id}`} className="underline"><T ar="الإيصال" /></Link>
        </div>
      ) : null}
      {sp.error === "transfer" ? (
        <div className="mx-[22px] mt-2 rounded-xl bg-danger/20 px-3 py-2 text-[12px] font-bold text-white">
          <T ar="التحويل ماحصلش — راجعي الصالون والمبلغ." />
        </div>
      ) : null}

      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.07] p-3">
        <div className="text-[13px] font-bold"><T ar="المنصة كسبت الشهر ده" /></div>
        <div className="num mt-1 font-kufi text-[22px] font-extrabold text-warnon"><Price p={money.earnedTotal} /></div>
        <div className="mt-2 space-y-1">
          {[
            { k: "sub", l: "اشتراكات محصّلة", v: money.subscription },
            { k: "comm", l: "عمولة الحجوزات (1% كارت)", v: money.bookingCommission },
            { k: "shopc", l: "عمولة المتجر (صفر دلوقتي)", v: money.shopCommission },
            { k: "del", l: "التوصيل — خط المنصة", v: money.shopDelivery },
          ].map((r) => (
            <div key={r.k} className="flex items-center justify-between text-[13px]">
              <span className="font-semibold text-white/55"><T ar={r.l} /></span>
              <span className="num font-bold"><Price p={r.v} /></span>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-[22px] mt-2 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-white/[.07] p-3">
          <div className="text-[12px] font-bold text-white/45"><T ar="مبيعات المتجر" /></div>
          <div className="num mt-1 text-[15px] font-bold"><Price p={money.shop.sales} /></div>
          <div className="text-[11px] font-semibold text-white/35"><span className="num">{money.shop.orders}</span> <T ar="طلب" /></div>
        </div>
        <div className="rounded-2xl bg-white/[.07] p-3">
          <div className="text-[12px] font-bold text-white/45"><T ar="إيراد الحجوزات" /></div>
          <div className="num mt-1 text-[15px] font-bold"><Price p={money.bookings.revenue} /></div>
          <div className="text-[11px] font-semibold text-white/35"><span className="num">{money.bookings.count}</span> <T ar="دفعة" /></div>
        </div>
        <div className="rounded-2xl bg-white/[.07] p-3">
          <div className="text-[12px] font-bold text-white/45"><T ar="كاش متحصّل" /></div>
          <div className="num mt-1 text-[15px] font-bold text-okon"><Price p={money.shop.collected} /></div>
        </div>
        <div className="rounded-2xl bg-white/[.07] p-3">
          <div className="text-[12px] font-bold text-white/45"><T ar="مستني التحصيل" /></div>
          <div className="num mt-1 text-[15px] font-bold text-warnon"><Price p={money.shop.awaiting} /></div>
        </div>
        <div className="col-span-2 rounded-2xl bg-white/[.07] p-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-white/45"><T ar="متجر ملغي (مش فلوس)" /></span>
            <span className="num text-[14px] font-bold text-white/60"><Price p={money.shop.cancelled} /></span>
          </div>
        </div>
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.07] p-3">
        <div className="flex items-center justify-between">
          <div className="text-[13px] font-bold"><T ar="تسوية الصالونات" /></div>
          <div className="num text-[12px] font-semibold text-white/45">
            <T ar="مستحق" /> <Price p={money.totals.stillDue} />
          </div>
        </div>
        <div className="mt-2 space-y-2">
          {money.salons.length === 0 ? (
            <div className="rounded-xl bg-black/20 px-2.5 py-2 text-[12px] font-semibold text-white/40"><T ar="مفيش حركة فلوس الشهر ده." /></div>
          ) : null}
          {money.salons.map((r) => (
            <div key={r.salonId} className="rounded-xl bg-black/20 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-[13px] font-bold">{r.name}</span>
                <span className="num shrink-0 text-[13px] font-extrabold"><Price p={r.netToSalon} /></span>
              </div>
              <div className="num mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] font-semibold text-white/45">
                <span><T ar="حجوزات" /> <Price p={r.bookingRevenue} /></span>
                <span><T ar="عمولة" /> −<Price p={r.bookingCommission} /></span>
                <span><T ar="متجر" /> <Price p={r.shopSales} /></span>
                {r.shopCommission ? <span><T ar="عمولة متجر" /> −<Price p={r.shopCommission} /></span> : null}
                <span><T ar="اشتراك" /> −<Price p={r.subscription} /></span>
                <span><T ar="اتحوّل" /> <Price p={r.transferred} /></span>
                <span className={r.stillDue > 0 ? "text-warnon" : "text-okon"}><T ar="باقي" /> <Price p={r.stillDue} /></span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <a href={`/api/export?what=money&salon=${r.salonId}&period=${period}`} className="rounded-lg bg-white/[.08] px-2 py-1 text-[11px] font-bold text-white/70"><T ar="كشف (CSV)" /></a>
                <a href={`/api/export?what=bookings&salon=${r.salonId}`} className="rounded-lg bg-white/[.08] px-2 py-1 text-[11px] font-bold text-white/70"><T ar="الحجوزات" /></a>
                <a href={`/api/export?what=customers&salon=${r.salonId}`} className="rounded-lg bg-white/[.08] px-2 py-1 text-[11px] font-bold text-white/70"><T ar="العملاء" /></a>
              </div>
              <form action={recordSalonTransfer} className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <input type="hidden" name="salonId" value={r.salonId} />
                <input type="hidden" name="period" value={period} />
                <input
                  name="amount"
                  inputMode="decimal"
                  defaultValue={Math.max(0, Math.round(r.stillDue / 100))}
                  className="num h-8 w-[74px] rounded-lg bg-white/[.08] px-2 text-[12px] font-bold text-white outline-none"
                  aria-label="amount"
                />
                <input name="method" placeholder="فودافون كاش" className="h-8 w-[92px] rounded-lg bg-white/[.08] px-2 text-[12px] font-semibold text-white outline-none" />
                <input name="reference" placeholder="رقم العملية" className="h-8 min-w-0 flex-1 rounded-lg bg-white/[.08] px-2 text-[12px] font-semibold text-white outline-none" />
                <button className="h-8 shrink-0 rounded-lg bg-rose px-2.5 text-[12px] font-bold text-white"><T ar="سجّلي التحويل" /></button>
              </form>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-[22px] mt-3 flex gap-1.5">
        <Link href="/admin/commissions" className="flex h-9 flex-1 items-center justify-center rounded-xl bg-white/[.07] text-[12px] font-bold text-white/70">
          <T ar="دفتر الحسابات" />
        </Link>
        <Link href="/admin/invoices" className="flex h-9 flex-1 items-center justify-center rounded-xl bg-white/[.07] text-[12px] font-bold text-white/70">
          <T ar="الاشتراكات" />
        </Link>
      </div>

      <div className="mx-[22px] mt-3 rounded-xl bg-white/[.05] p-2.5 text-[12px] font-semibold leading-relaxed text-white/45">
        <T ar="تسجيل التحويل بيسجل إن التحويل حصل ووقته وطريقته — المنصة مش بتحوّل فلوس من هنا." />
      </div>
    </div>
  );
}
