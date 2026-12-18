"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LocationPicker } from "@/components/location-picker";
import { PhotoInput } from "@/components/photo-input";
import { T } from "@/components/t";
import { createSalon, updateSalon, type FormState } from "@/lib/admin-crud";
import { DISTRICT_NAMES } from "@/lib/districts";

const PHOTOS = [
  "/photos/salon_int.jpg",
  "/photos/spa.jpg",
  "/photos/spa2.jpg",
  "/photos/spa3.jpg",
  "/photos/hair.jpg",
  "/photos/makeup_face.jpg",
  "/photos/lashes.jpg",
  "/photos/nails.jpg",
  "/photos/lavender.jpg",
  "/photos/team4.jpg",
  "/photos/team5.jpg",
  "/photos/team6.jpg",
];

export type SalonFormValues = {
  id?: string;
  name?: string;
  nameEn?: string;
  type?: string;
  district?: string;
  districtEn?: string;
  address?: string;
  addressEn?: string;
  phone?: string;
  tagline?: string;
  taglineEn?: string;
  coverPhoto?: string;
  openUntil?: string;
  lat?: number | null;
  lng?: number | null;
};

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="mt-3 block">
      <span className="text-[13px] font-bold text-white/70">{label}</span>
      {children}
      {error ? <span className="mt-1 block rounded-lg bg-dangerdeep/40 px-2 py-1 text-[13px] font-bold text-dangeron">{error}</span> : null}
    </label>
  );
}

const input =
  "mt-1 h-[42px] w-full rounded-xl border border-white/15 bg-white/10 px-3 text-[13px] font-semibold text-white outline-none placeholder:text-white/35 focus:border-rose";

/** both sides compared the way they are written: no harakat, no tatweel, one space, alef fixed */
function sameWord(a: string, b: string) {
  const norm = (v: string) =>
    v
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[\u0622\u0623\u0625]/g, "\u0627")
      .replace(/\s+/g, " ")
      .trim();
  return norm(a).includes(norm(b));
}

export function SalonForm({ mode, values }: { mode: "new" | "edit"; values?: SalonFormValues }) {
  const [state, action, pending] = useActionState<FormState, FormData>(mode === "new" ? createSalon : updateSalon, {});
  const [cover, setCover] = useState(values?.coverPhoto ?? "");
  // the map opens on downtown Cairo whatever area the admin typed, so a salon could be saved
  // with a pin in one district and the area field saying another. Watch the pin and say so.
  const [district, setDistrict] = useState(values?.district ?? "");
  const [pin, setPin] = useState<{ address: string; lat: number | null; lng: number | null }>({
    address: "",
    lat: values?.lat ?? null,
    lng: values?.lng ?? null,
  });
  // a rejected save must not cost the admin everything they typed: the fields are plain
  // uncontrolled inputs, and a validation answer can re-render the form empty. Keep the last
  // submitted draft and put it back when the answer is errors rather than a save.
  const formRef = useRef<HTMLFormElement>(null);
  const draftRef = useRef<Record<string, string> | null>(null);
  useEffect(() => {
    const draft = draftRef.current;
    const form = formRef.current;
    if (!draft || !form || !state.errors) return;
    for (const el of Array.from(form.elements)) {
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        if (!el.name || el.type === "file" || el.type === "hidden") continue;
        const v = draft[el.name];
        if (v !== undefined) el.value = v;
      } else if (el instanceof HTMLSelectElement) {
        const v = draft[el.name];
        if (v !== undefined) el.value = v;
      }
    }
    if (draft.coverPhoto !== undefined) setCover(draft.coverPhoto);
  }, [state]);

  const e = state.errors ?? {};
  const pinOff = district.trim().length > 1 && pin.lat != null && pin.address.trim().length > 0 && !sameWord(pin.address, district);

  return (
    <form
      ref={formRef}
      action={action}
      onSubmit={() => {
        const form = formRef.current;
        if (!form) return;
        const draft: Record<string, string> = {};
        new FormData(form).forEach((v, k) => {
          if (typeof v === "string") draft[k] = v;
        });
        draftRef.current = draft;
      }}
      className="px-[22px] pb-6"
    >
      {values?.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <input type="hidden" name="coverPhoto" value={cover} />

      {mode === "edit" ? (
        <p className="mt-1 rounded-xl bg-white/[.06] p-2 text-[13px] font-semibold leading-relaxed text-white/45">
          الاسم العربي هو المطلوب الوحيد. باقي الحقول اختيارية — كمّليها لما تقدر عشان الصالون يبان بالإنجليزي في وضع EN.
        </p>
      ) : null}
      <Field label="اسم الصالون (عربي)" error={e.name}>
        <input name="name" defaultValue={values?.name} placeholder="صالون ليلى بيوتي" className={input} />
      </Field>
      <Field label="الاسم بالإنجليزي" error={e.nameEn}>
        <input name="nameEn" defaultValue={values?.nameEn} placeholder="Layla Beauty Salon" className={input} dir="ltr" />
      </Field>

      <Field label="النوع" error={e.type}>
        <select name="type" defaultValue={values?.type ?? "SALON"} className={input}>
          <option value="SALON">صالون</option>
          <option value="SPA">سبا</option>
          <option value="INDIVIDUAL">كوافيرة أفراد (بتيجي للبيت)</option>
        </select>
      </Field>

      <div className="grid grid-cols-2 gap-2">
        <Field label="المنطقة" error={e.district}>
          {/* the area is picked from the market's list: a free-text area is how the same place
              ended up stored five different ways, so the list is offered and the server
              normalises whatever is typed against it */}
          <input
            name="district"
            list="district-options"
            defaultValue={values?.district}
            placeholder="المعادي"
            className={input}
            onChange={(ev) => setDistrict(ev.target.value)}
          />
          <datalist id="district-options">
            {DISTRICT_NAMES.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </Field>
        <Field label="المنطقة بالإنجليزي">
          <input name="districtEn" defaultValue={values?.districtEn} placeholder="Maadi" className={input} dir="ltr" />
        </Field>
      </div>

      <Field label="العنوان" error={e.address}>
        <input name="address" defaultValue={values?.address} placeholder="شارع 9، المعادي" className={input} />
      </Field>
      <Field label="العنوان بالإنجليزي">
        <input name="addressEn" defaultValue={values?.addressEn} placeholder="9 Street, Maadi" className={input} dir="ltr" />
      </Field>

      <div className="grid grid-cols-2 gap-2">
        <Field label="رقم التليفون" error={e.phone}>
          <input name="phone" defaultValue={values?.phone} placeholder="01000000002" inputMode="numeric" className={input} dir="ltr" />
        </Field>
        <Field label="دوام لحد">
          <input name="openUntil" defaultValue={values?.openUntil ?? "10 م"} placeholder="10 م" className={input} />
        </Field>
      </div>

      {mode === "new" ? (
        <Field label="اسم صاحبة الصالون (اختياري)">
          <input name="ownerName" placeholder="ليلى منصور" className={input} />
        </Field>
      ) : null}

      <Field label="وصف قصير" error={e.tagline}>
        <input name="tagline" defaultValue={values?.tagline} placeholder="صالون نسائي · منيكير ورموش وشعر" className={input} />
      </Field>
      <Field label="الوصف بالإنجليزي">
        <input name="taglineEn" defaultValue={values?.taglineEn} placeholder="Women's salon · nails, lashes & hair" className={input} dir="ltr" />
      </Field>

      <div className="mt-4">
        <span className="text-[13px] font-bold text-white/70">
          <T ar="موقع الصالون على الخريطة" />
        </span>
        <div className="mt-1">
          <LocationPicker
            label="اضغطي على الخريطة أو اسحبي الدبوس"
            hint="العنوان بيتكتب تلقائيًا من الخريطة، وتقدري تعدليه فوق"
            name="mapAddress"
            initialLat={values?.lat ?? null}
            initialLng={values?.lng ?? null}
            required={false}
            onPick={(p) => setPin(p)}
          />
        </div>
        {pinOff ? (
          <span className="mt-1 block rounded-lg bg-[#7A5B2A]/40 px-2 py-1 text-[13px] font-bold text-warnon">
            <T ar="الدبوس على" /> {pin.address} — <T ar="مش واضح إنه في" /> {district}.{" "}
            <T ar="اسحبي الدبوس على العنوان الصح قبل الحفظ." />
          </span>
        ) : null}
        {e.pin ? <span className="mt-1 block rounded-lg bg-dangerdeep/40 px-2 py-1 text-[13px] font-bold text-dangeron">{e.pin}</span> : null}
      </div>

      <div className="mt-4">
        <span className="text-[13px] font-bold text-white/70">
          <T ar="صورة الغلاف" />
        </span>
        <div className="mt-1.5">
          <PhotoInput
            value={cover}
            onChange={setCover}
            hint={<T ar="ارفعي صورة من الموبايل، أو اختاري واحدة من الصور الجاهزة تحت." />}
          />
        </div>
        {e.coverPhoto ? <span className="mt-1 block rounded-lg bg-dangerdeep/40 px-2 py-1 text-[13px] font-bold text-dangeron">{e.coverPhoto}</span> : null}
        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
          {PHOTOS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setCover(p)}
              className={`relative aspect-square overflow-hidden rounded-xl border-2 ${cover === p ? "border-rose" : "border-white/15"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt="" className="h-full w-full object-cover" />
              {cover === p ? <span className="absolute inset-0 grid place-items-center bg-black/35 text-[16px] text-white">✓</span> : null}
            </button>
          ))}
        </div>
      </div>

      {mode === "new" ? (
        <div className="mt-4 rounded-2xl bg-white/[.06] p-3">
          <div className="text-[13px] font-bold text-white/70"><T ar="أول خدمة (اختياري)" /></div>
          <p className="mt-1 text-[13px] font-semibold leading-relaxed text-white/45">
            <T ar="الصالون مش بيظهر في البحث غير لما يكون عنده خدمة بسعر أكبر من صفر — تقدر تضيفيها من هنا أو من صفحة الصالون بعدين." />
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Field label="اسم الخدمة" error={e.serviceName}>
              <input name="serviceName" placeholder="منيكير" className={input} />
            </Field>
            <Field label="التصنيف">
              <select name="serviceCategory" className={input} defaultValue="NAILS">
                <option value="NAILS">أظافر</option>
                <option value="LASHES">رموش</option>
                <option value="HAIR">شعر</option>
                <option value="MAKEUP">مكياج</option>
                <option value="SPA">سبا</option>
              </select>
            </Field>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Field label="السعر (ج.م)" error={e.servicePrice}>
              <input name="servicePrice" inputMode="numeric" placeholder="250" className={`${input} num`} />
            </Field>
            <Field label="المدة (دقيقة)" error={e.serviceMin}>
              <input name="serviceMin" inputMode="numeric" placeholder="60" className={`${input} num`} />
            </Field>
          </div>
        </div>
      ) : null}

      {e.form ? <div className="mt-3 rounded-xl bg-dangerdeep/40 p-2.5 text-[13px] font-bold text-dangeron">{e.form}</div> : null}
      {state.ok ? <div className="mt-3 rounded-xl bg-okdeep/30 p-2.5 text-[13px] font-bold text-okon"><T ar="اتحفظ ✓" /></div> : null}

      <button
        type="submit"
        disabled={pending}
        className="mt-5 flex h-[50px] w-full items-center justify-center rounded-2xl grad-rose font-kufi text-[14px] font-bold text-white disabled:opacity-50"
      >
        {pending ? <T ar="بيتحفظ…" /> : mode === "new" ? <T ar="إضافة الصالون" /> : <T ar="حفظ التعديلات" />}
      </button>
      <Link href="/admin/salons" className="mt-3 block text-center text-[13px] font-bold text-white/50">
        <T ar="رجوع للقايمة" />
      </Link>
    </form>
  );
}
