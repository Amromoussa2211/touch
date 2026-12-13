"use client";

import { useEffect, useRef, useState } from "react";
import { verifyOtp } from "@/lib/auth-actions";
import { T } from "@/components/t";

const LEN = 6;

export function OtpForm({ demoCode, minutes, pretty }: { demoCode: string | null; minutes: number; pretty: string }) {
  const [digits, setDigits] = useState(Array.from({ length: LEN }, () => ""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const filled = digits.every((d) => d !== "");
  const [left, setLeft] = useState(59);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  function setAt(i: number, v: string) {
    const clean = v.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[i] = clean;
    setDigits(next);
    if (clean && i < LEN - 1) refs.current[i + 1]?.focus();
    if (clean && i === LEN - 1) refs.current[LEN - 1]?.blur();
  }

  return (
    <form action={verifyOtp} className="mt-1 flex flex-1 flex-col justify-between gap-[clamp(10px,1.6vh,16px)] pb-5">
      <input type="hidden" name="code" value={digits.join("")} />

      <div className="rounded-3xl bg-card/70 px-[clamp(14px,2vh,22px)] py-[clamp(12px,2.4vh,24px)] text-center shadow-soft">
        <div className="flex items-center justify-center gap-2">
          <span className="flex h-[clamp(30px,4vh,42px)] w-[clamp(30px,4vh,42px)] items-center justify-center rounded-full bg-[#E6F6EC]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="#25A65B"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-1.6-.1a11 11 0 0 1-5.6-4.6c-.5-.8-.7-1.5-.6-2 0-.5.6-1.5 1.1-1.7.2-.1.5-.1.7 0 .2 0 .3.1.4.4l.7 1.5c.1.2 0 .4-.1.6l-.4.5c-.1.1-.2.3-.1.5.4.8 1.6 2 2.5 2.4.2.1.4 0 .5-.1l.5-.5c.1-.2.3-.2.5-.1l1.5.7c.2.1.3.3.3.5 0 .2 0 .4-.1.6Z"/></svg>
          </span>
          <span className="font-kufi text-[13px] font-bold text-ink"><T ar="الكود راح على واتساب" /></span>
          <span dir="ltr" className="num text-[13px] font-bold text-rosedeep">{pretty}</span>
        </div>
      </div>

      <div className="mt-[clamp(4px,1vh,12px)] flex justify-center gap-[clamp(6px,1.6vw,18px)]" dir="ltr">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            value={d}
            onChange={(e) => setAt(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
            }}
            inputMode="numeric"
            maxLength={1}
            className="num h-[clamp(52px,8vh,88px)] w-[clamp(38px,11.5vw,68px)] rounded-2xl border border-line bg-card text-center font-kufi text-[clamp(24px,3.4vh,34px)] font-bold shadow-soft outline-none focus:border-rose"
          />
        ))}
      </div>
      {demoCode ? (
        <div className="rounded-2xl border border-[#E7D2A8] bg-ambersoft px-3 py-2 text-center">
          <div className="text-[13px] font-extrabold text-warn"><T ar="كود ديمو · مفيش واتساب مربوط لسه" /></div>
          <div className="num mt-0.5 font-kufi text-[20px] font-bold tracking-[6px] text-ink">{demoCode}</div>
          <div className="mt-0.5 text-[13px] font-semibold text-soft"><T ar="صالح" /> <span className="num">{minutes}</span> <T ar="دقايق · بيتغير مع كل طلب" /></div>
        </div>
      ) : null}
      <div className="text-center text-[13px] font-semibold text-soft">
        {left > 0 ? (
          <span><T ar="لو ماجالكش، تقدري تبعتي تاني بعد" /> <span className="num font-bold text-ink">0:{String(left).padStart(2, "0")}</span></span>
        ) : (
          <a href="/login" className="font-bold text-rosedeep underline"><T ar="ابعتي الكود تاني" /></a>
        )}
      </div>

      <div className="rounded-3xl border border-line bg-card2 px-[clamp(14px,2vh,22px)] py-[clamp(12px,2.2vh,24px)] text-center">
        <div className="font-kufi text-[13px] font-bold text-ink"><T ar="ما وصلكش الكود؟" /></div>
        <div className="mt-[clamp(4px,1vh,10px)] text-[13px] font-semibold leading-6 text-soft"><T ar="استني لحظة وجربي تاني، أو ارجعي خطوة لتعديل الرقم. الكود بيوصل على واتساب في ثواني." /></div>
      </div>

      <div className="relative min-h-[56px] flex-1 overflow-hidden rounded-3xl max-h-[34vh]">
        <img src="/photos/spa2.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent px-4 pb-3 pt-8 text-right">
          <div className="text-[13px] font-bold text-white"><T ar="جمالك بيبدأ من هنا" /></div>
          <div className="text-[13px] font-semibold text-white/80"><T ar="أقرب صالون ليكي على بعد خطوة" /></div>
        </div>
      </div>

      <button
        type="submit"
        disabled={!filled}
        className={`flex h-[clamp(50px,6vh,58px)] w-full items-center justify-center rounded-2xl font-kufi text-[14.5px] font-bold ${
          filled
            ? "grad-rose text-white shadow-[0_12px_24px_-12px_rgba(109,63,214,.85)]"
            : "border border-line bg-card2 text-soft"
        }`}
      > <T ar="تأكيد" /> </button>
    </form>
  );
}
