"use client";

import { useActionState, useState, useTransition } from "react";
import { saveOffer, toggleOffer, deleteOffer, type OfferState } from "@/lib/offer-actions";
import { T } from "./t";

export type OfferValues = { id?: string; title?: string; subtitle?: string; badge?: string; isActive?: boolean };

export function OfferForm({ mode, values }: { mode: "new" | "edit"; values?: OfferValues }) {
  const [state, action, pending] = useActionState<OfferState, FormData>(saveOffer, {});
  const [active, setActive] = useState(values?.isActive ?? true);
  const e = state.errors ?? {};
  const field =
    "mt-1 w-full rounded-xl border border-line bg-card px-3 py-2.5 text-[13px] font-semibold text-ink outline-none placeholder:text-muted focus:border-rose";
  const label = "text-[13px] font-bold text-ink";

  return (
    <form action={action} className="space-y-3 px-[22px] pb-6">
      {values?.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <input type="hidden" name="isActive" value={active ? "1" : "0"} />

      <label className="block">
        <span className={label}><T ar="عنوان العرض" /></span>
        <input name="title" defaultValue={values?.title} className={field} placeholder="خصم ٢٠٪ على المانيكير" />
        {e.title ? <span className="mt-1 block rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">{e.title}</span> : null}
      </label>

      <label className="block">
        <span className={label}><T ar="تفاصيل العرض" /></span>
        <input name="subtitle" defaultValue={values?.subtitle} className={field} placeholder="بدل 400 ج.م · أي يوم قبل 3 العصر" />
        {e.subtitle ? <span className="mt-1 block rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">{e.subtitle}</span> : null}
      </label>

      <label className="block">
        <span className={label}><T ar="بادج قصير (اختياري)" /></span>
        <input name="badge" defaultValue={values?.badge} className={field} placeholder="-20%" maxLength={12} />
        {e.badge ? <span className="mt-1 block rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">{e.badge}</span> : null}
      </label>

      <button type="button" onClick={() => setActive((a) => !a)} className="flex w-full items-center justify-between rounded-xl border border-line bg-card px-3 py-2.5">
        <span className="text-[13px] font-bold text-ink"><T ar="ظاهر للعميلات" /></span>
        <span className={`h-6 w-11 rounded-full p-0.5 transition-colors ${active ? "bg-rose" : "bg-line"}`}>
          <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${active ? "-translate-x-5" : ""}`} />
        </span>
      </button>

      {state.ok ? <p className="rounded-xl bg-oksoft px-3 py-2 text-[13px] font-bold text-ok"><T ar="اتحفظ." /></p> : null}

      <button type="submit" disabled={pending} className="grad-rose flex h-[50px] w-full items-center justify-center rounded-2xl font-kufi text-[14px] font-bold text-white">
        {pending ? <T ar="بيتحفظ…" /> : mode === "new" ? <T ar="أضيفي العرض" /> : <T ar="احفظي التعديل" />}
      </button>
    </form>
  );
}

export function OfferRowActions({ id, isActive }: { id: string; isActive: boolean }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <button
        type="button"
        disabled={pending}
        onClick={() => start(() => void toggleOffer(id))}
        className={`tap44 h-[30px] rounded-lg px-2 text-[13px] font-bold ${isActive ? "bg-neutralsoft text-soft" : "bg-oksoft text-ok"}`}
      >
        {isActive ? <T ar="إخفاء" /> : <T ar="إظهار" />}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("تحذفي العرض ده خالص؟")) return;
          start(() => void deleteOffer(id));
        }}
        className="tap44 h-[30px] rounded-lg bg-dangersoft px-2 text-[13px] font-bold text-danger"
      >
        <T ar="حذف" />
      </button>
    </div>
  );
}
