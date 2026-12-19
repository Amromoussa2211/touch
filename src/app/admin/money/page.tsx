import Link from "next/link";
import type { ReactNode } from "react";
import { db } from "@/lib/db";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import { getLocale } from "@/lib/locale";
import { periodLabel, periodOf, platformMoney, recentPeriods } from "@/lib/money-ledger";
import { recordSalonTransfer } from "@/lib/admin-actions";

export const dynamic = "force-dynamic";

/**
 * The platform's money for one month, in three separate piles.
 *
 * Cash in the salons' hands is theirs: the platform never held it, so it can never be a
 * payable. Money the platform holds is the only money it can pay out. What the salons owe
 * comes off that money by deduction. The delivery fee is the platform's own line, and the
 * screen says which side of the door it was collected on.
 *
 * Every figure here comes from the same pass the salon's own statement reads, so the two
 * screens cannot disagree about the same salon in the same month. Nothing on this page
 * moves money: recording a transfer only records it.
 */
export default async function AdminMoney({ searchParams }: { searchParams: Promise<{ period?: string; done?: string; error?: string }> }) {
  const locale = await getLocale();
  const en = locale === "en";
  const sp = await searchParams;
  const period = /^\d{4}-\d{2}$/.test(sp.period ?? "") ? sp.period! : periodOf();
  const money = await platformMoney(period);
  const months = recentPeriods(6);
  const lastTransfer = sp.done === "transfer" ? await db.salonTransfer.findFirst({ orderBy: { recordedAt: "desc" } }) : null;
  const owed = money.owedBySalons;
  const own = money.ownShop;
  // what is left to pay out. It can be negative: the platform may already have transferred
  // more than this month's payable. The label says which of the two it is, and the figure
  // stays positive — a minus here used to read as a broken number.
  const leftToPay = money.totals.payable - money.totals.transferred;

  const pile = (title: ReactNode, sub: ReactNode, total: number, tone: string, rows: { k: string; l: ReactNode; v: number }[], foot?: { l: ReactNode; v: number }) => (
    <div className="mx-[22px] mt-2 rounded-2xl bg-white/[.07] p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[13px] font-bold">{title}</div>
          <div className="mt-0.5 text-[12px] font-semibold leading-relaxed text-white/40">{sub}</div>
        </div>
      </div>
      <div className={`num mt-1.5 font-kufi text-[20px] font-extrabold ${tone}`}>
        <Price p={total} />
      </div>
      <div className="mt-1.5 space-y-0.5">
        {rows.map((r) => (
          <div key={r.k} className="flex items-center justify-between text-[12px]">
            <span className="font-semibold text-white/50">{r.l}</span>
            <span className="num font-bold text-white/85">
              <Price p={r.v} />
            </span>
          </div>
        ))}
        {foot ? (
          <div className="flex items-center justify-between border-t border-white/10 pt-1 text-[12px]">
            <span className="font-semibold text-white/50">{foot.l}</span>
            <span className="num font-bold text-white/85">
              <Price p={foot.v} />
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5 md:px-0">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="فلوس المنصة" /></h1>
        <div className="mt-1 text-[13px] font-semibold text-white/45">
          {en ? null : <><T ar="شهر" /> </>}
          <span className="num">{periodLabel(period, locale)}</span> · <T ar="من الحجوزات والمتجر والاشتراكات" />
        </div>
        <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {months.map((m) => (
            <Link key={m} href={`/admin/money?period=${m}`} className={`shrink-0 rounded-full px-3 py-1.5 text-[12px] font-bold ${m === period ? "bg-white/15 text-white" : "bg-white/[.06] text-white/50"}`}>
              {periodLabel(m, locale)}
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

      {pile(
        <T ar="كاش في إيد الصالونات" />,
        <T ar="فلوسهم هما، وصلت لهم في الصالون — المنصة مامسكتهاش ولا مرة." />,
        money.cashInSalonsHands.total,
        "text-okon",
        [
          { k: "bc", l: <T ar="حجوزات كاش في الصالون" />, v: money.cashInSalonsHands.bookings },
          { k: "cod", l: <T ar="كاش متجر اتحصّل عند التسليم" />, v: money.cashInSalonsHands.shopCod },
        ],
        { l: <T ar="منها توصيل للمنصة اتلمّ عندهم" />, v: money.cashInSalonsHands.deliveryWithThem }
      )}

      {pile(
        <T ar="المنصة بتحتفظ بفلوس للصالونات" />,
        <T ar="دي الفلوس اللي المنصة مسكتها فعلًا، وهي اللي بتدفع منها أو بتخصم." />,
        money.heldForSalons.total,
        "text-warnon",
        [
          { k: "hs", l: <T ar="طلبات متجر مدفوعة للمنصة" />, v: money.heldForSalons.shopSales },
        ],
        { l: <T ar="توصيل للمنصة (مش للصالون)" />, v: money.heldForSalons.deliveryWithPlatform }
      )}

      {pile(
        <T ar="الصالونات مدينة للمنصة" />,
        <T ar="اشتراكات وعمولات الشهر — بتتخصم من فلوس المنصة، والباقي عليها." />,
        owed.total,
        "text-white",
        [
          { k: "os", l: <T ar="اشتراكات الشهر" />, v: owed.subscription },
          { k: "oc", l: <T ar="عمولة 1% على حجوزات الكارت" />, v: owed.commission },
          { k: "osc", l: <T ar="عمولة المتجر" />, v: owed.shopCommission },
          ...(owed.delivery ? [{ k: "od", l: <T ar="توصيل استلموه كاش عند التسليم" />, v: owed.delivery }] : []),
        ],
        { l: <T ar="منها اتخصم من فلوس المنصة" />, v: owed.deducted }
      )}

      {/* Touch's own products: the platform is the seller, so this money is its own and it
          is never a salon payable. Same three places as everything else: held, collected,
          or still on its way. */}
      {own.orders || own.cancelled ? (
        pile(
          <T ar="مبيعات Touch لنفسها" />,
          <T ar="منتجات متجر Touch: الفلوس دي للمنصة نفسها، ومش مستحق لأي صالون." />,
          own.sales,
          "text-okon",
          [
            { k: "ownHeld", l: <T ar="العميلة دفعت للمنصة" />, v: own.held },
            { k: "ownCash", l: <T ar="كاش استلمته المنصة عند التسليم" />, v: own.collected },
            { k: "ownTransit", l: <T ar="كاش لسه ما اتحصلش" />, v: own.inTransit },
            { k: "ownAwait", l: <T ar="إنستا باي لسه ما اتأكدش" />, v: own.awaitingPayment },
          ],
          { l: <T ar="منها توصيل على طلبات Touch" />, v: own.delivery }
        )
      ) : null}

      {own.refundDue > 0 ? (
        <div className="mx-[22px] mt-2 rounded-xl bg-danger/20 px-3 py-2 text-[12px] font-bold text-white">
          <T ar="مستحق ردّ للعميلات — طلبات اتلغت بعد ما اتدفعت" /> · <Price p={own.refundDue} />
        </div>
      ) : null}

      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.07] p-3">
        <div className="text-[13px] font-bold"><T ar="النتيجة" /></div>
        <div className="mt-1.5 space-y-1 text-[12px]">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white/50"><T ar="مستحق للصالونات بعد الخصم" /></span>
            <span className="num font-extrabold text-okon"><Price p={money.totals.payable} /></span>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white/50"><T ar="لسه على الصالونات" /></span>
            <span className="num font-extrabold text-warnon"><Price p={owed.stillOwed} /></span>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white/50"><T ar="اتحوّل بالفعل" /></span>
            <span className="num font-bold text-white/80"><Price p={money.totals.transferred} /></span>
          </div>
          <div className="flex items-center justify-between border-t border-white/10 pt-1">
            <span className="font-bold">
              {leftToPay < 0 ? <T ar="اتحوّل أكتر من مستحق الشهر" /> : <T ar="الباقي للصالونات" />}
            </span>
            <span className="num font-extrabold"><Price p={Math.abs(leftToPay)} /></span>
          </div>
        </div>
        <div className="mt-2 rounded-xl bg-black/20 px-2.5 py-2 text-[12px] font-semibold leading-relaxed text-white/45">
          <T ar="المنصة شايلة للصالونات" /> <Price p={money.heldForSalons.total} /> · <T ar="بتخصم منها" /> <Price p={owed.deducted} /> · <T ar="وبتدفع للصالونات" /> <Price p={money.totals.payable} />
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
          <div className="text-[12px] font-bold text-white/45"><T ar="لسه في الطريق (كاش)" /></div>
          <div className="num mt-1 text-[15px] font-bold text-warnon"><Price p={money.inTransit.cod} /></div>
        </div>
        <div className="rounded-2xl bg-white/[.07] p-3">
          <div className="text-[12px] font-bold text-white/45"><T ar="إنستاباي لسه ما اتأكدش" /></div>
          <div className="num mt-1 text-[15px] font-bold text-warnon"><Price p={money.inTransit.awaitingPayment} /></div>
        </div>
        <div className="col-span-2 rounded-2xl bg-white/[.07] p-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-bold text-white/45"><T ar="طلبات متجر اتلغت — مش فلوس" /></span>
            {/* a count of orders, not an amount: printing it through Price read five dead
                orders as 0.05 ج.م on a screen whose every other figure is money */}
            <span className="text-[14px] font-bold text-white/60">
              <span className="num">{money.shop.cancelled}</span> <T ar="طلب" />
            </span>
          </div>
        </div>
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.07] p-3">
        <div className="flex items-center justify-between">
          <div className="text-[13px] font-bold"><T ar="تسوية الصالونات" /></div>
          <div className="num text-[12px] font-semibold text-white/45">
            <T ar="مستحق" /> <Price p={money.totals.payable} />
          </div>
        </div>
        <div className="mt-2 space-y-2">
          {money.salons.length === 0 ? (
            <div className="rounded-xl bg-black/20 px-2.5 py-2 text-[12px] font-semibold text-white/40"><T ar="مفيش حركة فلوس الشهر ده." /></div>
          ) : null}
          {money.salons.map((r) => {
            const owes = r.net < 0;
            return (
              <div key={r.salonId} className="rounded-xl bg-black/20 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-[13px] font-bold">{r.name}</span>
                  <span className={`num shrink-0 text-[13px] font-extrabold ${owes ? "text-warnon" : "text-okon"}`}>
                    <Price p={Math.abs(r.net)} />
                  </span>
                </div>
                <div className="num mt-1 grid grid-cols-3 gap-1 text-[11px] font-semibold text-white/45">
                  <div>
                    <div><T ar="حصّلت بنفسها" /></div>
                    <div className="text-white/70"><Price p={r.collected.total} /></div>
                  </div>
                  <div>
                    <div><T ar="عند المنصة" /></div>
                    <div className="text-white/70"><Price p={r.held.total} /></div>
                  </div>
                  <div>
                    <div><T ar="عليها للمنصة" /></div>
                    <div className="text-white/70"><Price p={r.owed.total} /></div>
                  </div>
                </div>
                <div className="num mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[11px] font-semibold text-white/45">
                  <span><T ar="اتحوّل" /> <Price p={r.transferred} /></span>
                  <span className={owes ? "text-warnon" : "text-okon"}>
                    {owes ? <T ar="الباقي عليها" /> : <T ar="الباقي ليها" />} <Price p={Math.abs(r.balance)} />
                  </span>
                  {r.delivery.fee ? (
                    <span>
                      <T ar="توصيل" /> <Price p={r.delivery.fee} /> ·{" "}
                      {r.delivery.withSalon ? <T ar="معاها كاش" /> : <T ar="مع المنصة" />}
                    </span>
                  ) : null}
                  {r.inTransit.orders ? (
                    <span><T ar="في الطريق" /> <Price p={r.inTransit.cod + r.inTransit.awaitingPayment} /></span>
                  ) : null}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <a href={`/api/export?what=money&salon=${r.salonId}&period=${period}`} className="rounded-lg bg-white/[.08] px-2 py-1 text-[11px] font-bold text-white/70"><T ar="كشف (CSV)" /></a>
                  <a href={`/api/export?what=bookings&salon=${r.salonId}`} className="rounded-lg bg-white/[.08] px-2 py-1 text-[11px] font-bold text-white/70"><T ar="الحجوزات" /></a>
                  <a href={`/api/export?what=customers&salon=${r.salonId}`} className="rounded-lg bg-white/[.08] px-2 py-1 text-[11px] font-bold text-white/70"><T ar="العملاء" /></a>
                </div>
                {r.balance > 0 ? (
                  <form action={recordSalonTransfer} className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <input type="hidden" name="salonId" value={r.salonId} />
                    <input type="hidden" name="period" value={period} />
                    <input
                      name="amount"
                      inputMode="decimal"
                      defaultValue={Math.round(r.balance / 100)}
                      className="num h-8 w-[74px] rounded-lg bg-white/[.08] px-2 text-[12px] font-bold text-white outline-none"
                      aria-label="amount"
                    />
                    <input name="method" placeholder="فودافون كاش" className="h-8 w-[92px] rounded-lg bg-white/[.08] px-2 text-[12px] font-semibold text-white outline-none" />
                    <input name="reference" placeholder="رقم العملية" className="h-8 min-w-0 flex-1 rounded-lg bg-white/[.08] px-2 text-[12px] font-semibold text-white outline-none" />
                    <button className="h-8 shrink-0 rounded-lg bg-rose px-2.5 text-[12px] font-bold text-white"><T ar="سجّلي التحويل" /></button>
                  </form>
                ) : r.balance < 0 ? (
                  <div className="mt-1.5 rounded-lg bg-warn/15 px-2 py-1.5 text-[11px] font-bold text-warnon">
                    <T ar="مفيش تحويل — الصالون مدين للمنصة، والتخصم من مبيعات المتجر الجاية." />
                  </div>
                ) : null}
              </div>
            );
          })}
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
        <T ar="تسجيل التحويل بيسجل إن التحويل حصل ووقته وطريقته — المنصة مش بتحوّل فلوس من هنا. والاشتراك والعمولة بيتخصموا من فلوس المتجر اللي عند المنصة." />
      </div>
    </div>
  );
}
