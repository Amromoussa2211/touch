import { T } from "@/components/t";
import { getMoney, pct } from "@/lib/money-settings";
import { egpNumber } from "@/lib/money";

/**
 * Who pays whom, with the numbers the platform is actually running on.
 *
 * Every figure here is computed from src/lib/money-settings.ts, so this screen cannot
 * disagree with the ledger: change the commission and the example changes with it.
 */
export default async function ModelPage() {
  const money = await getMoney();
  const rate = pct(money.commissionSalon);
  const service = 55000; // a 550 EGP service, the example this screen has always used
  const commission = Math.round(service * money.commissionSalon);
  const month = 10 * commission;

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <div className="text-[13px] font-bold text-white/45"><T ar="Touch · لمسة" /></div>
        <h1 className="mt-1 font-kufi text-[19px] font-bold"><T ar="مين بيدفع لمين" /></h1>
        <p className="mt-1 text-[13px] font-semibold leading-relaxed text-white/50"> <T ar="العميلة بتدفع في المكان، والمنصة مش بتقبض من العميلة خالص." /> </p>
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.07] p-3">
        <div className="text-[13px] font-extrabold text-dangeron"><T ar="١) العميلة ← الصالون" /></div>
        <div className="mt-1 flex items-center justify-between text-[13px] font-bold">
          <span><T ar="سعر الخدمة كامل" /></span>
          <span className="num">{egpNumber(service)} <T ar="ج.م" /></span>
        </div>
        <div className="mt-2 space-y-1 text-[13px] font-semibold text-white/55">
          <div className="flex items-center justify-between"><span><T ar="كاش في الصالون" /></span><span className="num">{egpNumber(service)} <T ar="ج.م" /></span></div>
          <div className="flex items-center justify-between"><span><T ar="كارت على ماكينة الصالون" /></span><span className="num">{egpNumber(service)} <T ar="ج.م" /></span></div>
          <div className="flex items-center justify-between"><span><T ar="إيصال في حساب العميلة" /></span><span><T ar="تلقائي" /></span></div>
        </div>
      </div>

      <div className="mx-[22px] mt-2 rounded-2xl bg-white/[.07] p-3">
        <div className="text-[13px] font-extrabold text-warnon"><T ar="٢) الصالون ← Touch" /></div>
        <div className="mt-1 text-[13px] font-semibold text-white/45"><T ar="حاجتين بس، منفصلين عن بعض" /></div>
        <div className="mt-2 flex items-center justify-between text-[13px] font-bold">
          <span><T ar="اشتراك شهري ثابت — مهما حجز" /></span>
          <span className="num">{egpNumber(money.subscriptionSalon)} <T ar="ج.م / شهر" /></span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[13px] font-bold">
          <span><T ar="عمولة {pct}% على حجوزات الكارت" vars={{ pct: rate }} /></span>
          <span className="num">{egpNumber(commission)} <T ar="ج.م" /></span>
        </div>
        <div className="mt-1 text-[13px] font-semibold text-white/40">
          <T ar="الـ {fee} دي على حجز بـ {price} ج.م" vars={{ fee: egpNumber(commission), price: egpNumber(service) }} />
        </div>
      </div>

      <div className="mx-[22px] mt-2 rounded-2xl bg-white/[.07] p-3">
        <div className="text-[13px] font-extrabold text-white/60">
          <T ar="مثال شهر: 10 حجوزات بـ {price}" vars={{ price: egpNumber(service) }} />
        </div>
        <div className="mt-1.5 space-y-1 text-[13px] font-semibold text-white/55">
          <div className="flex items-center justify-between"><span><T ar="عمولة" /></span><span className="num">{egpNumber(month)} <T ar="ج.م" /></span></div>
          <div className="flex items-center justify-between"><span><T ar="الاشتراك الشهري" /></span><span className="num">{egpNumber(money.subscriptionSalon)} <T ar="ج.م" /></span></div>
        </div>
        <div className="mt-1.5 flex items-center justify-between border-t border-white/10 pt-1.5 text-[13px] font-bold">
          <span><T ar="إجمالي الشهر" /></span>
          <span className="num">{egpNumber(money.subscriptionSalon + month)} <T ar="ج.م" /></span>
        </div>
      </div>

      <div className="mx-[22px] mt-2 rounded-xl bg-white/[.05] p-2.5 text-[13px] font-semibold leading-relaxed text-white/50"> <T ar="الصالون بيحتفظ بكل سعر الخدمة (100%). Touch مش بتقبض من العميلة ولا بتعمل حساب بنكي للصالون — بتاخد الاشتراك والعمولة بس، والباقي بين العميلة والصالون." /> </div>
    </div>
  );
}
