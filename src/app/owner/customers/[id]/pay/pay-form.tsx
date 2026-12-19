"use client";

import { useState } from "react";
import { recordPayment } from "@/lib/owner-actions";
import { formatEGP } from "@/lib/money";
import { IconCash, IconCard, IconCheck, IconStamp, IconWhatsApp } from "@/components/icons";
import { redeemReward } from "@/lib/loyalty-actions";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import { PendingButton } from "@/components/pending-button";

export function PayForm({
  bookingId,
  price,
  serviceName,
  stampsAfter,
  total,
  commissionPct,
  rewardReady,
}: {
  bookingId: string;
  price: number;
  serviceName: string;
  stampsAfter: number;
  total: number;
  /** the card commission rate as a number to print, from the money settings */
  commissionPct: string;
  rewardReady?: boolean;
}) {
  const [method, setMethod] = useState<"CASH" | "CARD">("CASH");
  const [receipt, setReceipt] = useState(true);

  return (
    <>
      {rewardReady ? (
        <div className="mt-3 rounded-2xl border-[1.6px] border-ok bg-mintsoft p-3">
          <div className="flex items-center gap-1.5">
            <IconStamp size={14} className="text-ok" />
            <span className="text-[13px] font-extrabold text-ok"><T ar="مكافأة جاهزة" /></span>
          </div>
          <p className="mt-1 text-[13px] leading-relaxed font-semibold text-[#3F6B52]">
            <T ar="كارت العميلة كامل — تقدري تستخدمي المكافأة على الزيارة دي: الخدمة تتسجل بصفر، والكارت يرجع يبدأ من الأول." />
          </p>
          <form action={redeemReward} className="mt-2">
            <input type="hidden" name="bookingId" value={bookingId} />
            <button className="flex h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-ok text-[13px] font-extrabold text-white">
              <IconStamp size={13} /> <T ar="استخدمي المكافأة" />
            </button>
          </form>
        </div>
      ) : null}

    <form action={recordPayment}>
      <input type="hidden" name="id" value={bookingId} />
      <input type="hidden" name="method" value={method} />
      <input type="hidden" name="receipt" value={receipt ? "on" : ""} />

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="text-[13px] font-semibold text-muted"><T ar="الإجمالي المستحق" /></div>
        <div className="mt-1 flex items-center justify-between">
          <span className="text-[13px] font-bold">{serviceName}</span>
          <b className="num font-kufi text-[20px] font-bold text-rosedeep"><Price p={price} /></b>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {[
          { k: "CASH" as const, t: "كاش", s: "في الصالون", icon: <IconCash size={18} /> },
          { k: "CARD" as const, t: "كارت", s: "ماكينة الصالون", icon: <IconCard size={18} /> },
        ].map((m) => (
          <button
            key={m.k}
            type="button"
            onClick={() => setMethod(m.k)}
            className={`flex flex-col items-center gap-1 rounded-2xl border p-3 ${
              method === m.k ? "border-rose bg-blush2 text-rosedeep" : "border-line bg-card text-soft"
            }`}
          >
            {m.icon}
            <span className="text-[13px] font-bold">{m.t}</span>
            <span className="text-[13px] font-semibold text-muted">{m.s}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-semibold text-muted">{serviceName}</span>
          <span className="num font-bold"><Price p={price} /></span>
        </div>
        <div className="mt-1.5 flex items-center justify-between border-t border-line pt-1.5">
          <span className="text-[13px] font-bold"><T ar="الإجمالي" /></span>
          <b className="num text-[13px] font-extrabold text-rosedeep"><Price p={price} /></b>
        </div>
      </div>

      <div className="mt-3 rounded-2xl border border-[#E6DFC9] bg-ambersoft p-3">
        <div className="text-[13px] font-extrabold text-warn"><T ar="بعد الدفع هيتسجل" /></div>
        <div className="mt-1 flex items-center gap-1.5 text-[13px] font-bold">
          <IconCheck size={12} className="text-ok" />
          {rewardReady ? (
            <><T ar="كارت العميلة كامل — استخدام المكافأة بيرجّعه من الأول" /></>
          ) : (
            <><T ar="الختم" /><span className="num">{stampsAfter}</span><T ar="من" /><span className="num">{total}</span><T ar="في كارت العميلة" /></>
          )}
        </div>
        <div className="mt-1 text-[13px] font-semibold text-muted"> <T ar="عمولة Touch {pct}% بتتسجل كبند لوحدها في دفتر الحسابات على الدفع بالكارت بس — الكاش من غير عمولة، ومش بتتخصم من سعر الخدمة" vars={{ pct: commissionPct }} /> </div>
      </div>

      <button
        type="button"
        onClick={() => setReceipt((r) => !r)}
        className="mt-3 flex w-full items-center gap-2 rounded-xl bg-card p-2.5 text-right shadow-soft"
      >
        <span className={`flex h-5 w-5 items-center justify-center rounded-md border ${receipt ? "border-wa bg-wa text-white" : "border-[#DCC6CA]"}`}>
          {receipt ? <IconCheck size={12} /> : null}
        </span>
        <span className="flex-1 text-[13px] font-bold"><T ar="الإيصال يتسجل في حساب العميلة" /></span>
        <IconCheck size={14} className="text-wa" />
      </button>

      <PendingButton className="grad-rose mt-3 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl font-kufi text-[14px] font-bold text-white shadow-[0_12px_24px_-12px_rgba(109,63,214,.85)]">
        <IconCheck size={16} /> تم استلام <Price p={price} />
      </PendingButton>
      <div className="mt-2 text-center text-[13px] font-semibold text-muted"><T ar="المبلغ بيتسجل في الزيارة، والعميلة بتشوفه في حسابها" /></div>
    </form>
    </>
  );
}
