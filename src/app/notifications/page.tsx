import { BtnLink } from "@/components/ui";
import { IconBell, IconCalendar, IconStamp } from "@/components/icons";
import { T } from "@/components/t";

export default function NotificationsPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-6 pb-8">
      <div className="flex flex-1 flex-col items-center justify-start pt-[clamp(16px,3vh,30px)]">
        <div className="flex h-[88px] w-[88px] items-center justify-center rounded-[30px] bg-card text-rosedeep shadow-soft">
          <IconBell size={38} />
        </div>
        <h2 className="mt-5 text-center font-kufi text-[19px] font-bold"><T ar="فعّلي الإشعارات" /></h2>
        <p className="mt-2 max-w-[300px] text-center text-[13px] font-semibold leading-relaxed text-muted"> <T ar="عشان تعرفي أول ما يبقى فيه ميعاد فاضي عند صالون قريب منك." /> </p>
        <div className="mt-[clamp(12px,2.4vh,24px)] w-full space-y-[clamp(10px,1.8vh,18px)]">
          {[
            { i: <IconCalendar size={17} />, t: "تأكيد الحجز", s: "أول ما الصالون يرد عليكي" },
            { i: <IconBell size={17} />, t: "مواعيد فاضية قريبة", s: "لما حد يلغي في منطقتك" },
            { i: <IconStamp size={17} />, t: "عروض وأختام", s: "زيارة ببلاش لما تكمّلي الكارت" },
          ].map((r) => (
            <div key={r.t} className="flex items-center gap-3.5 rounded-2xl bg-card p-4 shadow-soft">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blush text-rosedeep">{r.i}</div>
              <div className="min-w-0">
                <div className="text-[13px] font-bold"><T ar={r.t} /></div>
                <div className="mt-0.5 text-[13px] font-semibold text-muted"><T ar={r.s} /></div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="relative mt-[clamp(10px,1.8vh,18px)] min-h-[56px] flex-1 overflow-hidden rounded-3xl">
        <img src="/photos/nails.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-4 pb-3 pt-8 text-right">
          <div className="text-[13px] font-bold text-white"><T ar="خليكي أول واحدة تعرف" /></div>
          <div className="text-[13px] font-semibold text-white/80"><T ar="مواعيد فاضية وعروض قريبة منك" /></div>
        </div>
      </div>
      <div className="mt-[clamp(14px,2.2vh,22px)] space-y-3">
        <p className="text-center text-[13px] font-semibold text-muted"><T ar="تقدري توقفيها في أي وقت من حسابك" /></p>
        <BtnLink href="/"><T ar="اسمحي بالإشعارات" /></BtnLink>
        <a href="/" className="block text-center text-[13px] font-bold text-muted"><T ar="مش دلوقتي" /></a>
      </div>
    </div>
  );
}
