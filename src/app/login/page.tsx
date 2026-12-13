import { requestOtp } from "@/lib/auth-actions";
import { Btn, TopBar } from "@/components/ui";
import { T } from "@/components/t";
import { providerStats } from "@/lib/queries";

export default async function LoginPhone({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const stats = await providerStats();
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

        <label className="text-[13px] font-bold text-soft"><T ar="رقم الموبايل" /></label>
        <div className="mt-2 flex h-[54px] items-center gap-2 rounded-2xl bg-card px-3 shadow-soft">
          <span className="num rounded-xl bg-blush px-2 py-1 text-[13px] font-bold text-ink2">+20</span>
          <input
            name="phone"
            inputMode="numeric"
            autoComplete="tel"
            defaultValue="01000000003"
            placeholder="010 2345 6789"
            className="num h-full flex-1 bg-transparent text-[16px] font-bold tracking-wide outline-none placeholder:font-semibold placeholder:text-[#C0A9AF]"
          />
        </div>
        <div className="mt-2 text-[13px] font-semibold text-muted"><T ar="رقم مصري · 11 رقم" /></div>
        {error === "phone" ? <div className="mt-3 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="اكتبي رقم مصري صحيح (11 رقم ويبدأ بـ 01)" /></div> : null}
        {error === "rate" ? <div className="mt-3 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="بعتنالك كود كذا مرة — استني ربع ساعة وجربي تاني" /></div> : null}

        <p className="text-[13px] leading-relaxed font-semibold text-muted"> <T ar="أوافق على" /> <span className="font-bold text-rosedeep"><T ar="الشروط والأحكام" /></span> <T ar="و" /> <span className="font-bold text-rosedeep"> <T ar="سياسة الخصوصية" /></span><T ar="، وإن الصالون ياخد رقمي عشان يرد عليّ." /> </p>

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
