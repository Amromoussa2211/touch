import { BtnLink } from "@/components/ui";
import { IconStamp, IconPin, IconWhatsApp } from "@/components/icons";
import { T } from "@/components/t";

export default function Welcome() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-6 pb-8">
      <div className="flex flex-1 flex-col items-center justify-center pt-10">
        <div className="flex h-[86px] w-[86px] items-center justify-center rounded-[26px] grad-rose shadow-[0_22px_44px_-20px_rgba(109,63,214,.9)]">
          <span className="font-kufi text-[42px] font-bold text-white">T</span>
        </div>
        <div className="mt-5 font-kufi text-[22px] font-bold tracking-[.18em]">Touch</div>
        <div className="mt-1 text-[15px] font-semibold text-rosedeep"><T ar="لمسة" /></div>
        <p className="mt-6 max-w-[290px] text-center text-[13px] font-semibold leading-relaxed text-muted"> <T ar="أهلاً بيكي في Touch — صالونات وسبا قريبة منك، احجزي موعدك في ثواني وادفعي في الصالون." /> </p>

        <div className="mt-9 w-full space-y-3">
          {[
            { icon: <IconWhatsApp size={18} />, t: "احجزي على واتساب", s: "رسالة واحدة والصالون بيكدّ" },
            { icon: <IconStamp size={18} />, t: "كارت أختام", s: "كل زيارة ختم لحد ما تاخدي واحدة ببلاش" },
            { icon: <IconPin size={18} />, t: "قريبة منك", s: "نتايج بالمسافة والتقييم في المعادي" },
          ].map((r) => (
            <div key={r.t} className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-soft">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blush text-rosedeep">{r.icon}</div>
              <div>
                <div className="text-[13px] font-bold"><T ar={r.t} /></div>
                <div className="text-[13px] font-semibold text-muted"><T ar={r.s} /></div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-8 space-y-3">
        <BtnLink href="/login"><T ar="يلا نبدأ" /></BtnLink>
        <BtnLink href="/login?type=stylist" tone="ghost"><T ar="سجّلي ككوافيرة حرة" /></BtnLink>
        <p className="text-center text-[13px] font-semibold text-muted"> <T ar="عندك حساب؟" /> <a href="/login" className="font-bold text-rosedeep"><T ar="سجلي دخول" /></a>
        </p>
      </div>
    </div>
  );
}
