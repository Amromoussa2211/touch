"use client";

import { useActionState, useRef, useState } from "react";
import { addTeamMember } from "@/lib/owner-actions";
import type { FormState } from "@/lib/admin-crud";
import { LocationPicker } from "@/components/location-picker";
import { T, useLocale } from "@/components/t";
import { translate } from "@/lib/i18n";
import { SPECIALTIES } from "@/lib/specialties";

/** the same stock covers the admin form offers, so a salon with no camera still has a cover */
const COVERS = [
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

const input =
  "mt-1 h-[42px] w-full rounded-xl border border-line bg-card px-3 text-[13px] font-semibold text-ink outline-none placeholder:font-semibold placeholder:text-soft focus:border-rose";

export type OwnerSalonValues = {
  type: string;
  name: string;
  nameEn: string;
  tagline: string;
  taglineEn: string;
  bio: string;
  bioEn: string;
  specialties: string[];
  specialtiesEn: string[];
  address: string;
  addressEn: string;
  phone: string;
  whatsapp: string;
  coverPhoto: string;
  openUntil: string;
  email: string;
  website: string;
  instagram: string;
  tiktok: string;
  xHandle: string;
  facebook: string;
  instapayUrl: string;
  district: string;
  districtEn: string;
  lat: number;
  lng: number;
};

function Field({
  label,
  error,
  hint,
  children,
}: {
  label: React.ReactNode;
  error?: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <label className="mt-2.5 block">
      <span className="text-[13px] font-bold text-soft">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-[13px] font-semibold text-muted">{hint}</span> : null}
      {error ? <span className="mt-1 block rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger"><T ar={error} /></span> : null}
    </label>
  );
}

export function SalonProfileForm({ values }: { values: OwnerSalonValues }) {
  // the save rides on an action this route already ships (see addTeamMember), so no
  // new server action is added to the deployment
  const [state, action, pending] = useActionState<FormState, FormData>(addTeamMember, {});
  const locale = useLocale();
  const t = (ar: string) => translate(locale, ar);
  const [cover, setCover] = useState(values.coverPhoto);
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<{ ar: string; en: string }[]>(
    values.specialties.slice(0, 5).map((ar, i) => ({ ar, en: values.specialtiesEn[i] ?? ar })),
  );
  const e = state.errors ?? {};
  // a rejected save hands back what she typed: the inputs are uncontrolled, so without this
  // the form would come back showing the stored values and her edit would be gone
  const shown: OwnerSalonValues = { ...values };
  for (const [k, val] of Object.entries(state.values ?? {})) {
    if (k in shown) (shown as unknown as Record<string, string>)[k] = val;
  }
  // a free stylist's page is the only one that draws a description and specialty chips
  const individual = shown.type === "INDIVIDUAL";

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setUploadError(null);
    try {
      const body = new FormData();
      body.append("files", files[0]);
      const res = await fetch("/api/uploads", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(
          data.error === "size" ? "الصورة أكبر من ٥ ميجا" : data.error === "type" ? "الملف لازم يكون صورة JPG أو PNG" : "الرفع فشل، جرّبي تاني",
        );
        return;
      }
      const url = (data.urls as string[])[0];
      if (url) setCover(url);
    } catch {
      setUploadError("الرفع فشل، جرّبي تاني");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function toggleSpecialty(sp: { ar: string; en: string }) {
    setChosen((prev) =>
      prev.some((x) => x.ar === sp.ar) ? prev.filter((x) => x.ar !== sp.ar) : prev.length >= 5 ? prev : [...prev, sp],
    );
  }

  return (
    <form action={action} className="px-[22px] pb-6">
      <input type="hidden" name="intent" value="profile" />
      <input type="hidden" name="coverPhoto" value={cover} />
      {individual ? <input type="hidden" name="specialties" value={JSON.stringify(chosen.map((x) => x.ar))} /> : null}
      {individual ? <input type="hidden" name="specialtiesEn" value={JSON.stringify(chosen.map((x) => x.en))} /> : null}

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-bold text-soft"><T ar="صورة الغلاف" /></span>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="h-[32px] rounded-xl bg-sel px-3 text-[13px] font-extrabold text-selfg disabled:opacity-50"
          >
            {busy ? <T ar="بنرفع…" /> : <T ar="ارفعي صورة" />}
          </button>
        </div>
        <div className="relative mt-2 h-[104px] overflow-hidden rounded-xl bg-blush">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cover} alt="" className="h-full w-full object-cover" />
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(ev) => upload(ev.target.files)} />
        {uploadError ? <div className="mt-1.5 text-[13px] font-bold text-danger">{uploadError}</div> : null}
        {e.coverPhoto ? <div className="mt-1.5 rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">{e.coverPhoto}</div> : null}
        <div className="mt-2 text-[13px] font-semibold text-muted"><T ar="أو اختاري من صورنا" /></div>
        <div className="mt-1.5 grid grid-cols-4 gap-1.5">
          {COVERS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setCover(p)}
              className={`relative aspect-square overflow-hidden rounded-lg border-2 ${cover === p ? "border-rose" : "border-transparent"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt="" className="h-full w-full object-cover" />
              {cover === p ? <span className="absolute inset-0 grid place-items-center bg-black/35 text-[16px] text-white">✓</span> : null}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <Field label={<T ar="اسم الصالون (عربي)" />} error={e.name}>
          <input name="name" defaultValue={shown.name} placeholder="صالون ليلى بيوتي" className={input} />
        </Field>
        <Field label={<T ar="الاسم بالإنجليزي" />} error={e.nameEn}>
          <input name="nameEn" defaultValue={shown.nameEn} placeholder="Layla Beauty Salon" className={input} dir="ltr" />
        </Field>
        <Field label={<T ar="وصف قصير" />} error={e.tagline}>
          <input name="tagline" defaultValue={shown.tagline} placeholder="صالون نسائي · منيكير ورموش وشعر" className={input} />
        </Field>
        <Field label={<T ar="الوصف بالإنجليزي" />}>
          <input name="taglineEn" defaultValue={shown.taglineEn} placeholder="Women's salon · nails, lashes & hair" className={input} dir="ltr" />
        </Field>
      </div>

      {individual ? (
        <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
          <Field label={<T ar="نبذة عنك" />} error={e.bio} hint={<T ar="بتظهر على صفحتك للعميلات" />}>
            <textarea
              name="bio"
              rows={4}
              defaultValue={shown.bio}
              placeholder="خبرتك، شغلك بيتميز بإيه، والمنطقة اللي بتخدمي فيها…"
              className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-2.5 text-[13px] font-semibold outline-none focus:border-rose"
            />
          </Field>
          <Field label={<T ar="النبذة بالإنجليزي" />}>
            <textarea
              name="bioEn"
              rows={3}
              defaultValue={shown.bioEn}
              dir="ltr"
              className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-2.5 text-[13px] font-semibold outline-none focus:border-rose"
            />
          </Field>
          <div className="mt-3">
            <span className="text-[13px] font-bold text-soft"><T ar="التخصصات" /> · <T ar="اختاري لحد ٥" /></span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {SPECIALTIES.map((sp) => {
                const on = chosen.some((x) => x.ar === sp.ar);
                return (
                  <button
                    key={sp.ar}
                    type="button"
                    onClick={() => toggleSpecialty(sp)}
                    className={`flex h-[32px] items-center gap-1 rounded-full px-3 text-[13px] font-bold ${
                      on ? "bg-sel text-selfg" : "border border-line bg-card text-soft"
                    }`}
                  >
                    {on ? "✓ " : null}
                    {t(sp.ar)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <Field label={<T ar="رقم التليفون" />} error={e.phone}>
          <input name="phone" defaultValue={shown.phone} inputMode="numeric" dir="ltr" placeholder="01000000002" className={`${input} num`} />
        </Field>
        <Field label={<T ar="رقم الواتساب" />} error={e.whatsapp} hint={<T ar="لو سبتيه فاضي بنستخدم رقم التليفون" />}>
          <input name="whatsapp" defaultValue={shown.whatsapp} inputMode="numeric" dir="ltr" placeholder="01000000002" className={`${input} num`} />
        </Field>
        <Field label={<T ar="دوام لحد" />}>
          <input name="openUntil" defaultValue={shown.openUntil} placeholder="10 م" className={input} />
        </Field>
      </div>

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="text-[13px] font-bold text-ink"><T ar="حساباتك ووسائل التواصل" /></div>
        <p className="mt-1 text-[13px] font-semibold leading-relaxed text-muted">
          <T ar="دي اللي بتظهر على ضهر بطاقتك في صفحتك، والعميلات بيوصلوا بيها ليكي. سيبها فاضية لو مش عايزة تظهر." />
        </p>
        <Field label={<T ar="إيميل" />} error={e.email}>
          <input name="email" defaultValue={shown.email} dir="ltr" inputMode="email" placeholder="salon@example.com" className={input} />
        </Field>
        <Field label={<T ar="موقعك" />} error={e.website}>
          <input name="website" defaultValue={shown.website} dir="ltr" placeholder="yasmine-beauty.com" className={input} />
        </Field>
        <Field label={<T ar="إنستجرام" />} error={e.instagram}>
          <input name="instagram" defaultValue={shown.instagram} dir="ltr" placeholder="@yasmine.beauty" className={input} />
        </Field>
        <Field label={<T ar="تيك توك" />} error={e.tiktok}>
          <input name="tiktok" defaultValue={shown.tiktok} dir="ltr" placeholder="@yasmine.beauty" className={input} />
        </Field>
        <Field label={<T ar="إكس (تويتر)" />} error={e.xHandle}>
          <input name="xHandle" defaultValue={shown.xHandle} dir="ltr" placeholder="@yasminebeauty" className={input} />
        </Field>
        <Field label={<T ar="فيسبوك" />} error={e.facebook}>
          <input name="facebook" defaultValue={shown.facebook} dir="ltr" placeholder="fb.com/yasmine.beauty" className={input} />
        </Field>
      </div>

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="text-[13px] font-bold text-ink"><T ar="الدفع بإنستا باي" /></div>
        <p className="mt-1 text-[13px] font-semibold leading-relaxed text-muted">
          <T ar="لو عندك لينك دفع من إنستا باي، العميلة هتلاقي زرار «ادفعي بإنستا باي» في صفحة الحجز. الفلوس بتروحلك على إنستا باي على طول، Touch مش بتمسكها. سيبيه فاضي لو مش عايزة." />
        </p>
        <Field label={<T ar="لينك إنستا باي" />} error={e.instapayUrl}>
          <input name="instapayUrl" defaultValue={shown.instapayUrl} dir="ltr" placeholder="https://ipn.eg/S/name/instapay/xxxxx" className={input} />
        </Field>
      </div>

      <div className="mt-3">
        <LocationPicker
          label={t("العنوان على الخريطة")}
          hint={t("اسحبي الدبوس أو دوسي على الخريطة، والعنوان بيتكتب لوحده — تقدري تعدليه تحت")}
          name="address"
          initialAddress={shown.address}
          initialLat={shown.lat}
          initialLng={shown.lng}
          required={false}
        />
        {e.address ? <div className="mt-1.5 rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger"><T ar={e.address} /></div> : null}
        {e.pin ? <div className="mt-1.5 rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger"><T ar={e.pin} /></div> : null}
      </div>

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <Field label={<T ar="العنوان بالإنجليزي" />}>
          <input name="addressEn" defaultValue={shown.addressEn} dir="ltr" className={input} />
        </Field>
      </div>

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-bold text-soft"><T ar="المنطقة" /></span>
          <span className="text-[13px] font-bold text-ink">{t(shown.district)}</span>
        </div>
        <p className="mt-1 text-[13px] font-semibold leading-relaxed text-muted">
          <T ar="المنطقة هي اللي بتحدد مين يلاقيكي في البحث، فبتتظبط من الإدارة — كلمي الدعم لو محتاجة تغييرها." />
        </p>
      </div>

      {e.form ? <div className="mt-3 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar={e.form} /></div> : null}
      {state.ok ? (
        <div className="mt-3 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok">
          <T ar="اتحفظ ✓ — التعديل ظاهر للعميلات على طول" />
        </div>
      ) : null}

      <button
        disabled={pending}
        className="mt-4 flex h-[52px] w-full items-center justify-center rounded-2xl grad-rose font-kufi text-[14.5px] font-bold text-white disabled:opacity-50"
      >
        {pending ? <T ar="بيتحفظ…" /> : <T ar="حفظ التعديلات" />}
      </button>
    </form>
  );
}
