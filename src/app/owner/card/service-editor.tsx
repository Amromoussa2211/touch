"use client";

import { useState } from "react";
import { createService, deleteService, toggleService, updateService } from "@/lib/service-actions";
import { formatEGP } from "@/lib/money";
import { IconCheck, IconClose } from "@/components/icons";
import { T, useLocale } from "@/components/t";
import { Price } from "@/components/l10n";

type Service = {
  id: string;
  name: string;
  nameEn?: string | null;
  durationMin: number;
  price: number;
  category: string;
  note: string | null;
  noteEn?: string | null;
  popular: boolean;
  isActive: boolean;
};

const CATS = [
  { k: "NAILS", l: "منيكير" },
  { k: "LASHES", l: "رموش" },
  { k: "HAIR", l: "شعر" },
  { k: "MAKEUP", l: "مكياج" },
  { k: "SPA", l: "سبا" },
];

function Fields({ svc, sage }: { svc?: Service; sage?: boolean }) {
  return (
    <>
      <input
        name="name"
        defaultValue={svc?.name ?? ""}
        placeholder="اسم الخدمة"
        className="h-9 w-full rounded-lg border border-line bg-card px-2.5 text-[13px] font-bold outline-none"
      />
      <div className="mt-1.5 flex gap-1.5">
        <label className="flex-1">
          <span className="mb-0.5 block text-[13px] font-bold text-muted"><T ar="المدة (دقيقة)" /></span>
          <input
            name="durationMin"
            inputMode="numeric"
            defaultValue={svc?.durationMin ?? 60}
            className="num h-9 w-full rounded-lg border border-line bg-card px-2 text-[13px] font-bold outline-none"
          />
        </label>
        <label className="flex-1">
          <span className="mb-0.5 block text-[13px] font-bold text-muted"><T ar="السعر (ج.م)" /></span>
          <input
            name="price"
            inputMode="decimal"
            defaultValue={svc ? svc.price / 100 : ""}
            placeholder="350"
            className="num h-9 w-full rounded-lg border border-line bg-card px-2 text-[13px] font-bold outline-none"
          />
        </label>
        <label className="flex-1">
          <span className="mb-0.5 block text-[13px] font-bold text-muted"><T ar="النوع" /></span>
          <select
            name="category"
            defaultValue={svc?.category ?? "NAILS"}
            className="h-9 w-full rounded-lg border border-line bg-card px-1 text-[13px] font-bold outline-none"
          >
            {CATS.map((c) => (
              <option key={c.k} value={c.k}>
                {c.l}
              </option>
            ))}
          </select>
        </label>
      </div>
      <input
        name="note"
        defaultValue={svc?.note ?? ""}
        placeholder="تفاصيل قصيرة (اختياري) — مع تنظيف الجلد"
        className="mt-1.5 h-9 w-full rounded-lg border border-line bg-card px-2.5 text-[13px] font-semibold outline-none"
      />
      <label className="mt-1.5 flex items-center gap-1.5 text-[13px] font-bold text-soft">
        <input type="checkbox" name="popular" defaultChecked={svc?.popular} className="h-3.5 w-3.5 accent-[#BE5F72]" /> <T ar="الأكثر طلباً" /> </label>
    </>
  );
}

export function ServiceEditor({ services, sage }: { services: Service[]; sage: boolean }) {
  const locale = useLocale();
  const [editing, setEditing] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const accent = sage ? "grad-sage" : "grad-rose";

  return (
    <div className="space-y-1.5">
      {services.map((s) => (
        <div key={s.id} className={`rounded-xl bg-card p-2.5 shadow-soft ${s.isActive ? "" : "opacity-55"}`}>
          {editing === s.id ? (
            <form action={updateService}>
              <input type="hidden" name="id" value={s.id} />
              <Fields svc={s} sage={sage} />
              <div className="mt-2 flex gap-1.5">
                <button className={`flex h-8 flex-1 items-center justify-center gap-1 rounded-lg ${accent} text-[13px] font-bold text-white`}>
                  <IconCheck size={11} /> <T ar="حفظ" /> </button>
                <button type="button" onClick={() => setEditing(null)} className="flex h-8 w-9 items-center justify-center rounded-lg border border-line text-soft">
                  <IconClose size={11} />
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[13px] font-bold">{locale === "en" && s.nameEn ? s.nameEn : s.name}</span>
                    {s.popular ? <span className="rounded bg-rosesoft px-1 py-0.5 text-[13px] font-extrabold text-rosedeep"><T ar="الأكثر طلباً" /></span> : null}
                    {!s.isActive ? <span className="rounded bg-neutralsoft px-1 py-0.5 text-[13px] font-extrabold text-soft"><T ar="مخفية" /></span> : null}
                  </div>
                  <div className="num mt-0.5 text-[13px] font-semibold text-muted">
                    {s.durationMin} <T ar="دقيقة" /> {(locale === "en" && s.noteEn ? s.noteEn : s.note) ? ` · ${locale === "en" && s.noteEn ? s.noteEn : s.note}` : ""}
                  </div>
                </div>
                <b className="num shrink-0 text-[13px] font-extrabold text-rosedeep"><Price p={s.price} /></b>
              </div>
              <div className="mt-1.5 flex gap-1.5">
                <button type="button" onClick={() => setEditing(s.id)} className="h-7 flex-1 rounded-md bg-blush text-[13px] font-bold text-ink2"> <T ar="تعديل" /> </button>
                <form action={toggleService} className="flex-1">
                  <input type="hidden" name="id" value={s.id} />
                  <button className="h-7 w-full rounded-md bg-blush text-[13px] font-bold text-ink2">{s.isActive ? <T ar="إخفاء" /> : <T ar="إظهار" />}</button>
                </form>
                <form action={deleteService} className="flex-1">
                  <input type="hidden" name="id" value={s.id} />
                  <button className="h-7 w-full rounded-md bg-rosesoft text-[13px] font-bold text-danger"><T ar="حذف" /></button>
                </form>
              </div>
            </>
          )}
        </div>
      ))}

      {adding ? (
        <form action={createService} className="rounded-xl bg-card p-2.5 shadow-soft">
          <Fields sage={sage} />
          <div className="mt-2 flex gap-1.5">
            <button className={`flex h-8 flex-1 items-center justify-center gap-1 rounded-lg ${accent} text-[13px] font-bold text-white`}>
              <IconCheck size={11} /> <T ar="إضافة الخدمة" /> </button>
            <button type="button" onClick={() => setAdding(false)} className="flex h-8 w-9 items-center justify-center rounded-lg border border-line text-soft">
              <IconClose size={11} />
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#D9C2C6] text-[13px] font-bold text-rosedeep"
        > <T ar="+ إضافة خدمة" /> </button>
      )}
    </div>
  );
}
