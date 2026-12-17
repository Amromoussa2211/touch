import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/session";
import { ownerSalon } from "@/lib/queries";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import { getLocale } from "@/lib/locale";
import { periodLabel, periodOf, recentPeriods, salonStatement } from "@/lib/money-ledger";
import { longDateIn } from "@/lib/format";

export const dynamic = "force-dynamic";

/**
 * The salon's month on one page, as separate lines and never one blended number:
 * what customers paid it, what the platform kept, its subscription, what it sold in
 * the shop, and what is left. The delivery fee is shown apart, because it is the
 * platform's line and belongs to nobody's net.
 */
export default async function OwnerStatement({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const user = await requireOwner();
  const salon = await ownerSalon(user.id);
  if (!salon) redirect("/welcome");
  const locale = await getLocale();
  const en = locale === "en";
  const sp = await searchParams;
  const period = /^\d{4}-\d{2}$/.test(sp.period ?? "") ? sp.period! : periodOf();
  const st = await salonStatement(salon.id, period);
  if (!st) redirect("/welcome");
  const months = recentPeriods(6);

  return (
    <div className="pb-24">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="كشف الحساب" /></h1>
        <div className="mt-1 text-[13px] font-semibold text-muted">
          <T ar="شهر" /> <span className="num">{periodLabel(period)}</span> · {salon.name}
        </div>
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {months.map((m) => (
            <Link
              key={m}
              href={`/owner/statement?period=${m}`}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold ${m === period ? "bg-ink text-white" : "bg-card text-muted shadow-soft"}`}
            >
              {periodLabel(m)}
            </Link>
          ))}
        </div>
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        {st.lines.map((line) => {
          const negative = line.amount < 0;
          const strong = line.key === "net";
          return (
            <div
              key={line.key}
              className={`flex items-start justify-between gap-3 py-1.5 text-[13px] ${strong ? "mt-1 border-t border-line pt-2" : "border-b border-line last:border-b-0"}`}
            >
              <span className={`min-w-0 font-semibold ${strong ? "font-extrabold text-ink" : "text-muted"}`}>
                {en ? line.en : line.ar}
                {line.key === "bookingRevenue" ? <span className="num text-muted"> · {st.bookingCount}</span> : null}
              </span>
              <span className={`num shrink-0 font-bold ${strong ? "text-[14px] text-rosedeep" : negative ? "text-danger" : "text-ink"}`}>
                {negative ? "−" : ""}
                <Price p={Math.abs(line.amount)} />
              </span>
            </div>
          );
        })}
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center justify-between">
          <div className="text-[13px] font-bold"><T ar="حالة التحويل" /></div>
          <span className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${st.stillDue > 0 ? "bg-ambersoft text-warn" : "bg-oksoft text-ok"}`}>
            {st.stillDue > 0 ? <T ar="مستحق" /> : <T ar="اتحول بالكامل" />}
          </span>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[13px] font-semibold text-muted">
          <T ar="اتحوّل لك الشهر ده" /> <span className="num"><Price p={st.transferred} /></span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[13px] font-extrabold">
          <T ar="الباقي لك" /> <span className="num text-rosedeep"><Price p={st.stillDue} /></span>
        </div>

        {st.transfers.length ? (
          <div className="mt-2 space-y-1">
            {st.transfers.map((t) => (
              <Link key={t.id} href={`/transfer/${t.id}`} className="flex items-center justify-between gap-2 rounded-xl bg-neutralsoft px-2.5 py-2 text-[12px] font-semibold">
                <span className="min-w-0 truncate">
                  {longDateIn(t.recordedAt, en ? "en" : "ar", "Africa/Cairo")} · {t.method}
                  {t.reference ? <span className="text-muted"> · {t.reference}</span> : null}
                </span>
                <span className="num shrink-0 font-bold"><Price p={t.amount} /></span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="mt-2 rounded-xl bg-neutralsoft px-2.5 py-2 text-[12px] font-semibold text-muted">
            <T ar="لسه مفيش تحويلات مسجّلة الشهر ده." />
          </div>
        )}
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="text-[13px] font-bold"><T ar="نزّلي بياناتك" /></div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <a href={`/api/export?what=money&period=${period}`} className="flex h-9 items-center rounded-xl border border-line bg-card px-2.5 text-[12px] font-bold text-ink"><T ar="كشف الحساب (CSV)" /></a>
          <a href="/api/export?what=bookings" className="flex h-9 items-center rounded-xl border border-line bg-card px-2.5 text-[12px] font-bold text-ink"><T ar="الحجوزات" /></a>
          <a href="/api/export?what=customers" className="flex h-9 items-center rounded-xl border border-line bg-card px-2.5 text-[12px] font-bold text-ink"><T ar="العملاء" /></a>
          <a href="/api/export?what=orders" className="flex h-9 items-center rounded-xl border border-line bg-card px-2.5 text-[12px] font-bold text-ink"><T ar="طلبات المتجر" /></a>
        </div>
      </div>

      <div className="mx-[22px] mt-3 rounded-xl bg-card p-2.5 text-[12px] font-semibold leading-relaxed text-muted shadow-soft">
        <T ar="التوصيل على طلبات المتجر بيتحسب مرة واحدة على الطلب وبيكون خط للمنصة، مش جزء من صافي حسابك. والكاش اللي بتحصليه من عملائك مسجّل هنا كمرجع، مش مبلغ عليكي." />
      </div>
    </div>
  );
}
