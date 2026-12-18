import Link from "next/link";
import { requestOtp } from "@/lib/auth-actions";
import { Btn, TopBar } from "@/components/ui";
import { T } from "@/components/t";
import { providerStats } from "@/lib/queries";
import { COUNTRIES } from "@/lib/countries";
import { PhoneField } from "@/components/phone-field";
import { PHONE_RULES } from "@/lib/phone";

export default async function LoginPhone({ searchParams }: { searchParams: Promise<{ error?: string; type?: string }> }) {
  const { error, type } = await searchParams;
  const stats = await providerStats();
  // the field follows the number, so it starts on the home market: a stale country
  // cookie used to hand an Egyptian number the UAE dial code and rules
  const initialCountry = "EG";
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-5">
      <TopBar title="رقم موبايلك" sub="هنبعتلك كود تفعيل على الواتساب عشان نتأكد إنه رقمك." back="/welcome" />
      <form action={requestOtp} className="mt-1 flex flex-1 flex-col justify-between gap-[clamp(10px,1.6vh,16px)] pb-5">
          <div className="rounded-3xl bg-card/70 px-[clamp(14px,2vh,22px)] py-[clamp(12px,2.4vh,24px)] text-center shadow-soft">
            <span className="mx-auto flex h-[clamp(46px,6.4vh,66px)] w-[clamp(46px,6.4vh,66px)] items-center justify-center rounded-full bg-[#E6F6EC]">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="#25A65B"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-1.6-.1a11 11 0 0 1-5.6-4.6c-.5-.8-.7-1.5-.6-2 0-.5.6-1.5 1.1-1.7.2-.1.5-.1.7 0 .2 0 .3.1.4.4l.7 1.5c.1.2 0 .4-.1.6l-.4.5c-.1.1-.2.3-.1.5.4.8 1.6 2 2.5 2.4.2.1.4 0 .5-.1l.5-.5c.1-.2.3-.2.5-.1l1.5.7c.2.1.3.3.3.5 0 .2 0 .4-.1.6Z"/></svg>
            </span>
            <div className="mt-[clamp(8px,1.4vh,14px)] font-kufi text-[13px] font-bold text-ink"><T ar="كود التفعيل بيوصلك على واتساب" /></div>
            <div className="mt-1 text-[13px] font-semibold text-muted"><T ar="من غير رسايل SMS ومن غير كلمة سر" /></div>
          </div>

        {/* asked once, here: the type is fixed to the number, so the next screen only has to
            create the account it was told to create */}
        <div className="rounded-3xl bg-card/70 p-1 shadow-soft">
          <div className="grid grid-cols-3 gap-1">
            <label className="cursor-pointer">
              <input type="radio" name="type" value="customer" defaultChecked={type !== "stylist" && type !== "salon"} className="peer sr-only" />
              <span className="flex h-[40px] items-center justify-center rounded-[18px] text-[13px] font-bold text-soft peer-checked:bg-sel peer-checked:text-selfg">
                <T ar="عميلة" />
              </span>
            </label>
            <label className="cursor-pointer">
              <input type="radio" name="type" value="stylist" defaultChecked={type === "stylist"} className="peer sr-only" />
              <span className="flex h-[40px] items-center justify-center rounded-[18px] text-[13px] font-bold text-soft peer-checked:bg-sel peer-checked:text-selfg">
                <T ar="كوافيرة حرة" />
              </span>
            </label>
            <label className="cursor-pointer">
              <input type="radio" name="type" value="salon" defaultChecked={type === "salon"} className="peer sr-only" />
              <span className="flex h-[40px] items-center justify-center rounded-[18px] text-[13px] font-bold text-soft peer-checked:bg-sel peer-checked:text-selfg">
                <T ar="صالون" />
              </span>
            </label>
          </div>
          <div className="px-2 pt-1 pb-0.5 text-center text-[13px] font-semibold text-muted">
            <T ar="النوع بيتبت مع الرقم — مش بيتغير بعد كده" />
          </div>
        </div>

        <PhoneField
          initial={initialCountry}
          options={COUNTRIES.map((c) => ({
            code: c.code,
            label: c.label,
            labelEn: c.labelEn,
            dial: c.dial,
            hint: PHONE_RULES[c.code].hint,
            placeholder: PHONE_RULES[c.code].placeholder,
          }))}
        />
        {error === "phone" ? <div className="mt-3 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الرقم مش واضح — اكتبيه بالكود الدولي زي ‎+971 50 123 4567" /></div> : null}
        {error === "rate" ? <div className="mt-3 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="بعتنالك كود كذا مرة — استني ربع ساعة وجربي تاني" /></div> : null}
        {error === "blocked" ? <div className="mt-3 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الحساب ده موقوف. كلّمي الدعم لو ده مش صح." /></div> : null}
        {error === "deleted" ? <div className="mt-3 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الحساب ده اتحذف. لو عايزة ترجعي كلمي الدعم." /></div> : null}

        <p className="text-[13px] leading-relaxed font-semibold text-muted"> <T ar="أوافق على" />{" "}
          <Link href="/terms" className="font-bold text-rosedeep underline"><T ar="الشروط والأحكام" /></Link>{" "}
          <T ar="و" />{" "}
          <Link href="/privacy" className="font-bold text-rosedeep underline"><T ar="سياسة الخصوصية" /></Link>
          <T ar="، وإن الصالون ياخد رقمي عشان يرد عليّ." /> </p>

        <div className="relative min-h-[56px] flex-1 overflow-hidden rounded-3xl max-h-[34vh]">
          <img src="/photos/salon_int.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-4 pb-3 pt-8 text-right">
            <div className="num text-[13px] font-bold text-white"><span className="num">{stats.providers}</span> <T ar="مزوّد مستنيينك" /></div>
            <div className="text-[13px] font-semibold text-white/80"><T ar="احجزي في ثواني وادفعي في الصالون" /></div>
          </div>
        </div>
        <div>
          <Btn><T ar="ابعتي الكود" /></Btn>
          <p className="mt-3 text-center text-[13px] font-semibold text-muted"><T ar="رقمك مش بيظهر لحد غير الصالون اللي بتحجزي عنده" /></p>
        </div>
      </form>
    </div>
  );
}
