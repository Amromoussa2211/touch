import { platformStats } from "@/lib/queries";
import { formatEGP } from "@/lib/money";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import { MrrLabel } from "@/components/mrr-label";
import { getMoney, pct } from "@/lib/money-settings";
import { egpNumber } from "@/lib/money";

export default async function RevenuePage() {
  const stats = await platformStats();
  const money = await getMoney();
  const mr = stats.mr;
  // the example on the model card is computed, not written: it is the rate in force
  const examplePrice = 35000;
  const exampleFee = Math.round(examplePrice * money.commissionSalon);
  // commission is 5% of a card payment, so the average is over the salons that paid one this
  // month, not over every subscription row: stylists pay no subscription and a salon with no
  // card booking carries no commission, and dividing by them reported a number nobody earned
  const avgCommission = stats.commissionSalons > 0 ? Math.round(stats.commissionTotal / stats.commissionSalons) : 0;
  // MRR is what the active rows are worth this month; the ledger is what has actually been
  // recorded. They are printed together and named apart, so neither is read as the other.
  const uncollected = Math.max(0, mr.amount - stats.subscriptionCollected);

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <div className="text-[13px] font-bold text-white/45"><T ar="Touch · لمسة · ناحية المنصة" /></div>
        <h1 className="mt-1 font-kufi text-[19px] font-bold"><T ar="موديل الإيراد" /></h1>
        <p className="mt-1 text-[13px] font-semibold leading-relaxed text-white/50"> <T ar="مصدرين دلوقتي، والتالت قريب — كلها من الصالون مش من العميلة." /> </p>
      </div>

      <div className="mt-3 space-y-2 px-[22px]">
        <div className="rounded-2xl bg-white/[.07] p-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[13px] font-bold"><T ar="اشتراك شهري" /></div>
              <div className="text-[13px] font-semibold text-white/45"><T ar="باقة النمو — ثابت مهما حجزت" /></div>
            </div>
            <div className="text-left">
              <div className="num font-kufi text-[16px] font-bold">499</div>
              <div className="text-[13px] font-semibold text-white/45"><T ar="ج.م / شهر" /></div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl bg-white/[.07] p-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[13px] font-bold"><T ar="عمولة على الحجز" /></div>
              <div className="text-[13px] font-semibold text-white/45"><T ar="{pct}% على حجوزات الكارت — حجز {price} ج.م = {fee} ج.م" vars={{ pct: pct(money.commissionSalon), price: egpNumber(examplePrice), fee: egpNumber(exampleFee) }} /></div>
            </div>
            <div className="text-left">
              <div className="num font-kufi text-[16px] font-bold">{pct(money.commissionSalon)}%</div>
              <div className="text-[13px] font-semibold text-white/45"><T ar="من سعر الخدمة" /></div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-dashed border-white/15 p-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[13px] font-bold text-white/70"><T ar="باقات إعلان ممول" /></div>
              <div className="text-[13px] font-semibold text-white/35"><T ar="ظهور أول 3 نتايج أو بانر في منطقتك" /></div>
            </div>
            <div className="text-left">
              <div className="text-[13px] font-bold text-white/50"><T ar="قريباً" /></div>
              <div className="text-[13px] font-semibold text-white/30"><T ar="مش متاح دلوقتي" /></div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.07] p-3">
        <div className="text-[13px] font-bold"><T ar="الشهر الحالي من الداتا" /></div>
        {[
          { k: "subs", l: <><T ar="اشتراك شهري متكرر (MRR)" /> · <MrrLabel mr={mr} /></>, v: <Price p={stats.mrr} /> },
          { k: "comm", l: <T ar="عمولات الحجوزات بالكارت" />, v: <Price p={stats.commissionTotal} /> },
        ].map((r) => (
          <div key={r.k} className="mt-1.5 flex items-center justify-between gap-2 text-[13px]">
            <span className="min-w-0 font-semibold text-white/55">{r.l}</span>
            <span className="num shrink-0 font-bold">{r.v}</span>
          </div>
        ))}
        <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2">
          <span className="text-[13px] font-bold"><T ar="إجمالي الشهر" /></span>
          <span className="num font-kufi text-[14px] font-bold text-warnon"><Price p={stats.total} /></span>
        </div>
        <div className="num mt-1.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-white/40">
          <span><T ar="محصّل من الاشتراكات الشهر ده" /></span>
          <span className="shrink-0"><Price p={stats.subscriptionCollected} /></span>
        </div>
        {uncollected > 0 ? (
          <div className="num mt-1 flex items-center justify-between gap-2 text-[13px] font-bold text-warnon">
            <span><T ar="لسه ماتحصّلش من المتأخرين" /></span>
            <span className="shrink-0"><Price p={uncollected} /></span>
          </div>
        ) : null}
        <div className="num mt-1.5 text-[13px] font-semibold text-white/40">
          <T ar="متوسط العمولة للصالون الشهر ده:" /> <Price p={avgCommission} />
        </div>
      </div>

      <div className="mx-[22px] mt-3">
        <a href="/admin/money" className="flex h-10 items-center justify-center rounded-xl bg-white/10 text-[13px] font-bold text-white/80">
          <T ar="فلوس الشهر من الحجوزات والمتجر والاشتراكات" />
        </a>
      </div>

      <div className="mx-[22px] mt-3 rounded-xl bg-white/[.05] p-2.5 text-[13px] font-semibold leading-relaxed text-white/45"> <T ar="مفيش نسبة على فلوس الخدمة نفسها — Touch مش وسيط دفع، عشان كده مفيش تعقيد مع البنوك ولا رسوم تحويل." /> </div>
    </div>
  );
}
