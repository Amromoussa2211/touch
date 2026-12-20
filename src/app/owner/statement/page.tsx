import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/session";
import { ownerSalon } from "@/lib/queries";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import { getLocale } from "@/lib/locale";
import { periodLabel, periodOf, recentPeriods, salonStatement } from "@/lib/money-ledger";
import { longDateIn, shortDateIn } from "@/lib/format";

export const dynamic = "force-dynamic";

/**
 * The salon's month, in the order the money actually moves.
 *
 * What she took herself is hers and nobody owes it to her. What the platform holds is the
 * only thing it can pay her. What she owes is deducted from that, not transferred. The
 * number at the end says which way it goes, and the delivery fee is the platform's own
 * line in both directions.
 *
 * One sign rule, here and on every money screen: every figure printed is a positive
 * amount. A block or a line that takes money away says so in words (the chip on the
 * block, the word on the line), never with a minus sign, because a minus on its own
 * reads as an error as often as it reads as a deduction.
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

  // the whole month in one sentence, so the arithmetic is visible and not a black box
  const owedToHer = st.net > 0;
  const settled = st.net === 0 && st.balance === 0;

  return (
    <div className="pb-24">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="كشف الحساب" /></h1>
        <div className="mt-1 text-[13px] font-semibold text-muted">
          {en ? null : <><T ar="شهر" /> </>}
          <span className="num">{periodLabel(period, locale)}</span> · {salon.name}
        </div>
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {months.map((m) => (
            <Link
              key={m}
              href={`/owner/statement?period=${m}`}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold ${m === period ? "bg-ink text-white" : "bg-card text-muted shadow-soft"}`}
            >
              {periodLabel(m, locale)}
            </Link>
          ))}
        </div>
      </div>

      {/* the month's bookings themselves: the one figure the home screen prints and no
          ledger line explained. Booked, still to come, revenue so far, and what of it is
          money she has written down. */}
      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft" data-keep-clear>
        <div className="text-[14px] font-extrabold text-ink"><T ar="حجوزات الشهر" /></div>
        <div className="mt-0.5 text-[12px] font-semibold leading-relaxed text-muted">
          <T ar="حجوزات الشهر نفسه — الإيراد اللي في لوحتك، وتفصيله بند بند." />
        </div>
        <div className="mt-2">
          <div className="flex items-start justify-between gap-3 border-b border-line py-1.5 text-[13px]">
            <span className="min-w-0 font-semibold text-muted">
              <T ar="حجوزات مؤكدة وخلصت" />
              <span className="num text-[12px]"> · {st.booked.count} <T ar="حجز" /></span>
            </span>
            <span data-testid="statement-booked-value" className="num shrink-0 font-bold text-ink"><Price p={st.booked.value} /></span>
          </div>
          <div className="flex items-start justify-between gap-3 border-b border-line py-1.5 text-[13px]">
            <span className="min-w-0 font-semibold text-muted">
              <T ar="لسه جاية بعد النهاردة" />
              <span className="num text-[12px]"> · {st.booked.upcomingCount} <T ar="حجز" /> · <T ar="مش في الإيراد لسه" /></span>
            </span>
            <span data-testid="statement-upcoming" className="num shrink-0 font-bold text-ink"><Price p={st.booked.upcomingValue} /></span>
          </div>
          <div className="flex items-start justify-between gap-3 border-b border-line py-1.5 text-[13px]">
            <span className="min-w-0 font-extrabold text-ink">
              <T ar="إيراد الشهر لحد النهاردة" />
              <span className="block text-[12px] font-semibold text-muted"><T ar="نفس الرقم اللي في لوحتك" /></span>
            </span>
            <span data-testid="statement-revenue" className="num shrink-0 font-extrabold text-rosedeep"><Price p={st.booked.toDate} /></span>
          </div>
          <div className="flex items-start justify-between gap-3 border-b border-line py-1.5 text-[13px]">
            <span className="min-w-0 font-semibold text-muted"><T ar="اتحصّل منه" /></span>
            <span data-testid="statement-paid" className="num shrink-0 font-bold text-ok"><Price p={st.booked.paid} /></span>
          </div>
          <div className="flex items-start justify-between gap-3 py-1.5 text-[13px]">
            <span className="min-w-0 font-semibold text-muted">
              <T ar="لسه من غير تسجيل دفع" />
              <span className="num text-[12px]"> · {st.booked.unpaidCount} <T ar="حجز" /></span>
            </span>
            <span data-testid="statement-unpaid" className="num shrink-0 font-bold text-warn"><Price p={st.booked.unpaid} /></span>
          </div>
        </div>
      </div>

      {st.blocks.map((block) => {
        const tone = block.key === "collected" ? "text-ok" : block.key === "held" ? "text-ink" : "text-danger";
        return (
          <div key={block.key} className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[14px] font-extrabold text-ink">{en ? block.en : block.ar}</div>
                <div className="mt-0.5 text-[12px] font-semibold leading-relaxed text-muted">{en ? block.hintEn : block.hintAr}</div>
              </div>
              {block.key === "collected" ? (
                <span className="shrink-0 rounded-full bg-oksoft px-2 py-0.5 text-[11px] font-bold text-ok"><T ar="مش على المنصة" /></span>
              ) : block.key === "owed" ? (
                <span className="shrink-0 rounded-full bg-dangersoft px-2 py-0.5 text-[11px] font-bold text-danger"><T ar="خصم" /></span>
              ) : null}
            </div>
            <div className="mt-2">
              {block.lines.map((line) => (
                <div key={line.key} className="flex items-start justify-between gap-3 border-b border-line py-1.5 text-[13px] last:border-b-0">
                  <span className="min-w-0 font-semibold text-muted">
                    {en ? line.en : line.ar}
                    {line.count ? (
                      <span className="num text-[12px]"> · {line.count} <T ar="حجز" /></span>
                    ) : null}
                  </span>
                  <span data-testid={`statement-line-${line.key}`} className={`num shrink-0 font-bold ${line.amount < 0 ? "text-danger" : "text-ink"}`}>
                    <Price p={Math.abs(line.amount)} />
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex items-center justify-between border-t border-line pt-2 text-[13px] font-extrabold">
              <span>{en ? block.totalEn : block.totalAr}</span>
              <span data-testid={`statement-block-${block.key}`} className={`num ${tone}`}>
                <Price p={block.total} />
              </span>
            </div>
            {/* the total is one number; these are the lines that make it, each one a visit */}
            {block.key === "owed" && st.owedLines.length ? (
              <div className="mt-2 border-t border-line pt-1.5">
                <div className="text-[12px] font-bold text-muted"><T ar="كل بند في اللي عليك، منين" /></div>
                <div className="mt-1">
                  {st.owedLines.map((l) => (
                    <div key={l.id} className="flex items-start justify-between gap-3 py-1 text-[12px]">
                      <span className="min-w-0 font-semibold text-muted">
                        <span className="num">{shortDateIn(l.at, locale, "Africa/Cairo")}</span> · {en ? l.en : l.ar}
                      </span>
                      <span className="num shrink-0 font-bold text-danger"><Price p={Math.abs(l.amount)} /></span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        );
      })}

      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[14px] font-extrabold"><T ar="النتيجة" /></div>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
              owedToHer ? "bg-oksoft text-ok" : settled ? "bg-neutralsoft text-muted" : "bg-dangersoft text-danger"
            }`}
          >
            {owedToHer ? <T ar="مستحق لك" /> : settled ? <T ar="الحساب متساوي" /> : <T ar="مستحق عليك للمنصة" />}
          </span>
        </div>
        <div className="mt-1 font-kufi text-[22px] font-extrabold">
          <span className={owedToHer ? "text-ok" : settled ? "text-ink" : "text-danger"}>
            <Price p={Math.abs(st.net)} />
          </span>
        </div>
        <div className="num mt-1 text-[12px] font-semibold leading-relaxed text-muted">
          <T ar="اللي المنصة شايلاه لك" /> <Price p={st.held.total} /> · <T ar="واللي عليك بيتخصم منه" />{" "}
          <Price p={st.owed.total} />
        </div>

        <div className="mt-2.5 border-t border-line pt-2">
          <div className="flex items-center justify-between text-[13px] font-semibold text-muted">
            <T ar="اتحوّل لك الشهر ده" /> <span className="num"><Price p={st.transferred} /></span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[13px] font-extrabold">
            <span>{owedToHer ? <T ar="الباقي لك" /> : <T ar="الباقي عليك" />}</span>
            <span className={`num ${st.balance < 0 ? "text-danger" : "text-rosedeep"}`}>
              <Price p={Math.abs(st.balance)} />
            </span>
          </div>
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
        ) : null}
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center justify-between">
          <div className="text-[13px] font-bold"><T ar="التوصيل — خط المنصة" /></div>
          <span className="num text-[13px] font-bold"><Price p={st.delivery.fee} /></span>
        </div>
        <div className="mt-1 text-[12px] font-semibold leading-relaxed text-muted">
          {st.delivery.withSalon > 0 ? (
            <T ar="مش من حقك. العميلة بتدفعه للمنصة وقت الطلب، وعلى طلبات الدفع عند الاستلام بتستلميه كاش مع الطلب — والجزء ده متحسب في «مستحق عليك» فوق." />
          ) : (
            <T ar="مش من حقك ولا عليك، ومش داخل الصافي. العميلة بتدفعه للمنصة وقت الطلب." />
          )}
        </div>
        <div className="num mt-1.5 flex flex-wrap gap-x-3 text-[12px] font-semibold text-muted">
          <span><T ar="مع المنصة" /> <Price p={st.delivery.withPlatform} /></span>
          <span><T ar="استلمتيه كاش" /> <Price p={st.delivery.withSalon} /></span>
        </div>
      </div>

      {st.inTransit.orders > 0 ? (
        <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
          <div className="text-[13px] font-bold"><T ar="لسه مش فلوس" /></div>
          <div className="num mt-1 space-y-0.5 text-[12px] font-semibold text-muted">
            {st.inTransit.cod ? (
              <div className="flex items-center justify-between">
                <T ar="طلبات كاش لسه ما اتحصّلتش" /> <Price p={st.inTransit.cod} />
              </div>
            ) : null}
            {st.inTransit.awaitingPayment ? (
              <div className="flex items-center justify-between">
                <T ar="طلبات إنستاباي لسه ما اتأكدتش" /> <Price p={st.inTransit.awaitingPayment} />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {st.pendingSubscription > 0 ? (
        <div className="mx-[22px] mt-3 rounded-xl bg-ambersoft p-2.5 text-[12px] font-semibold leading-relaxed text-warn">
          <T ar="اشتراك الشهر لسه ما اتسجلش — مش داخل الحساب ده." /> <span className="num"><Price p={st.pendingSubscription} /></span>
        </div>
      ) : null}

      <div className="mx-[22px] mt-3 rounded-xl bg-card p-2.5 text-[12px] font-semibold leading-relaxed text-muted shadow-soft">
        <T ar="الاشتراك والعمولة بيتخصموا من فلوس المتجر اللي عند المنصة — مش بتحوّلي حاجة، والكاش اللي بتحصليه من عملائك بيفضل معاك." />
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
    </div>
  );
}
