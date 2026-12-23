"use client";

import { useEffect, useRef, useState } from "react";
import { submitStylistApplication } from "@/lib/stylist-actions";
import { Btn } from "@/components/ui";
import { IconCheck, IconClose } from "@/components/icons";
import { LocationPicker } from "@/components/location-picker";
import { CURRENCIES, type Currency } from "@/lib/money";
import { PHONE_RULES, toAsciiDigits } from "@/lib/phone";
import { T, useLocale } from "@/components/t";
import { translate } from "@/lib/i18n";
import { AreaPicker } from "@/components/area-picker";

type Row = { name: string; price: string; min: string };

/** what a half-filled salon form looks like while it is being kept for her */
type Draft = {
  name: string;
  nameEn: string;
  tagline: string;
  taglineEn: string;
  district: string;
  whatsapp: string;
  phone: string;
  cover: string;
  photos: string[];
  rows: Row[];
  address: string;
  lat: number | null;
  lng: number | null;
};

// the draft belongs to one account, never to the browser (same rule as the stylist form)
const DRAFT_KEY = "touch_salon_draft";
const draftKeyFor = (scope: string) => `${DRAFT_KEY}:${scope}`;

/** the server's own shape rule for her market, so the browser can check before sending */
function phoneOk(raw: string, country: string): boolean {
  const rule = PHONE_RULES[country] ?? PHONE_RULES.EG;
  let d = (raw || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith(rule.dial)) d = d.slice(rule.dial.length);
  while (d.startsWith("0")) d = d.slice(1);
  return rule.re.test(d);
}

export function SalonForm({
  draftScope,
  defaults,
  country,
  areas,
  currency,
  center,
  zoom,
  serverError,
}: {
  /** the signed-in account: the draft key carries it so it is never shared across accounts */
  draftScope: string;
  defaults?: {
    name: string;
    nameEn: string;
    tagline: string;
    taglineEn: string;
    district: string;
    whatsapp: string;
    phone: string;
    cover: string;
    photos: string[];
    rows: Row[];
    address?: string;
    lat?: number;
    lng?: number;
  };
  country: string;
  areas: string[];
  currency: Currency;
  center: [number, number];
  zoom: number;
  serverError?: string;
}) {
  const locale = useLocale();
  const rule = PHONE_RULES[country] ?? PHONE_RULES.EG;
  const money = CURRENCIES[currency]?.[locale] ?? currency;

  const [name, setName] = useState(defaults?.name ?? "");
  const [nameEn, setNameEn] = useState(defaults?.nameEn ?? "");
  const [tagline, setTagline] = useState(defaults?.tagline ?? "");
  const [taglineEn, setTaglineEn] = useState(defaults?.taglineEn ?? "");
  const [district, setDistrict] = useState(defaults?.district ?? areas[0] ?? "");
  const [whatsapp, setWhatsapp] = useState(defaults?.whatsapp ?? "");
  const [phone, setPhone] = useState(defaults?.phone ?? "");
  const [cover, setCover] = useState(defaults?.cover ?? "");
  const [photos, setPhotos] = useState<string[]>(defaults?.photos ?? []);
  const [rows, setRows] = useState<Row[]>(defaults?.rows?.length ? defaults.rows : [{ name: "", price: "", min: "" }]);
  const [pin, setPin] = useState<{ address: string; lat: number | null; lng: number | null }>({
    address: defaults?.address ?? "",
    lat: defaults?.lat ?? null,
    lng: defaults?.lng ?? null,
  });
  const [ready, setReady] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  // a refused submit is answered at the top of the form, where the eye already is
  const topRef = useRef<HTMLDivElement>(null);
  // once she edits anything, the server's last complaint is stale and goes away
  const [dirty, setDirty] = useState(false);
  const [uploading, setUploading] = useState<"" | "cover" | "photos">("");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const coverRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef<HTMLInputElement>(null);

  // the same rule as the stylist form: a refused submit must not cost her the form
  useEffect(() => {
    try {
      window.localStorage.removeItem(DRAFT_KEY);
      const raw = window.localStorage.getItem(draftKeyFor(draftScope));
      const d = raw ? (JSON.parse(raw) as Partial<Draft>) : null;
      if (d && (serverError || !defaults)) {
        if (typeof d.name === "string") setName(d.name);
        if (typeof d.nameEn === "string") setNameEn(d.nameEn);
        if (typeof d.tagline === "string") setTagline(d.tagline);
        if (typeof d.taglineEn === "string") setTaglineEn(d.taglineEn);
        if (typeof d.district === "string" && d.district) setDistrict(d.district);
        if (typeof d.whatsapp === "string") setWhatsapp(d.whatsapp);
        if (typeof d.phone === "string") setPhone(d.phone);
        if (typeof d.cover === "string") setCover(d.cover);
        if (Array.isArray(d.photos)) setPhotos(d.photos);
        if (Array.isArray(d.rows) && d.rows.length) setRows(d.rows);
        if (typeof d.address === "string" || typeof d.lat === "number") {
          setPin({ address: d.address ?? "", lat: d.lat ?? null, lng: d.lng ?? null });
        }
      }
    } catch {
      // a browser that refuses storage keeps the form in memory only
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    const draft: Draft = { name, nameEn, tagline, taglineEn, district, whatsapp, phone, cover, photos, rows, address: pin.address, lat: pin.lat, lng: pin.lng };
    try {
      window.localStorage.setItem(draftKeyFor(draftScope), JSON.stringify(draft));
    } catch {
      // storage blocked: the form still works
    }
  }, [ready, draftScope, name, nameEn, tagline, taglineEn, district, whatsapp, phone, cover, photos, rows, pin]);

  function setRow(i: number, patch: Partial<Row>) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }

  async function upload(files: FileList | null, target: "cover" | "photos") {
    if (!files?.length) return;
    setUploadError(null);
    setUploading(target);
    try {
      const body = new FormData();
      for (const f of Array.from(files)) body.append("files", f);
      const res = await fetch("/api/uploads", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(
          data.error === "size" ? "الصورة أكبر من ٥ ميجا" : data.error === "type" ? "الملف لازم يكون صورة JPG أو PNG" : "الرفع فشل، جرّبي تاني",
        );
        return;
      }
      const urls = (data.urls as string[]) ?? [];
      if (target === "cover") setCover(urls[0] ?? "");
      else setPhotos((prev) => [...prev, ...urls].slice(0, 5));
    } catch {
      setUploadError("الرفع فشل، جرّبي تاني");
    } finally {
      setUploading("");
      if (target === "cover" && coverRef.current) coverRef.current.value = "";
      if (target === "photos" && photosRef.current) photosRef.current.value = "";
    }
  }

  const filledServices = rows.filter((r) => r.name.trim().length >= 2 && Number(r.price) > 0 && Number(r.min) >= 10);

  // only what is actually missing, checked before anything is sent
  function collectMissing(): string[] {
    const out: string[] = [];
    if (name.trim().length < 3) out.push("اكتبي اسم الصالون");
    if (nameEn.trim().length < 3) out.push("اكتبي اسم الصالون بالإنجليزي");
    if (tagline.trim().length < 10) out.push("اكتبي وصف قصير للصالون");
    if (taglineEn.trim().length < 10) out.push("اكتبي الوصف بالإنجليزي");
    if (!district) out.push("اختاري منطقتك");
    if (!phoneOk(whatsapp, country)) out.push("اكتبي رقم واتساب صح لبلدك");
    if (!phoneOk(phone, country)) out.push("اكتبي رقم تليفون صح لبلدك");
    if (!cover) out.push("لازم صورة غلاف للصالون");
    if (!photos.length) out.push("لازم صورة واحدة على الأقل من الصالون");
    if (!filledServices.length) out.push("ضيفي خدمة واحدة على الأقل بسعر ومدة صح");
    if (pin.lat == null || pin.lng == null) out.push("حددي مكانك على الخريطة");
    return out;
  }
  const missing = showMissing ? collectMissing() : [];

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    if (collectMissing().length) {
      e.preventDefault();
      setShowMissing(true);
      requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
      return;
    }
    // not cleared here: a refused submit needs the draft. The status page clears it once the
    // application is actually saved.
  }

  return (
    <form
      action={submitStylistApplication}
      onSubmit={onSubmit}
      onChange={() => setDirty(true)}
      className="space-y-3 px-[22px] pb-8"
    >
      <input type="hidden" name="intent" value="salon" />
      <div ref={topRef} className="scroll-mt-4">
        <div className="text-[12px] font-semibold text-muted">
          <T ar="الحقول اللي عليها * مطلوبة. لو ناقص حاجة، بنقولك كلها مرة واحدة هنا." />
        </div>
        {(serverError && !dirty) || missing.length ? (
          <div className="mt-2 rounded-xl bg-dangersoft p-2.5">
            {serverError && !dirty ? (
              <div className="text-[13px] font-bold text-danger">
                <T ar={serverError} />
              </div>
            ) : null}
            {missing.length ? (
              <>
                <div className="text-[13px] font-extrabold text-danger">
                  <T ar="ناقص:" />
                </div>
                <ul className="mt-1 list-inside list-disc space-y-0.5 text-[13px] font-semibold text-dangerdeep">
                  {missing.map((m) => (
                    <li key={m}>
                      <T ar={m} />
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
      <input type="hidden" name="services" value={JSON.stringify(filledServices.map((r) => ({ name: r.name, price: Number(r.price), min: Number(r.min) })))} />
      <input type="hidden" name="cover" value={cover} />
      <input type="hidden" name="photos" value={JSON.stringify(photos)} />

      <Card title="اسم الصالون *" hint="الاسم اللي العميلات هيشوفوه — عربي وإنجليزي">
        <Field name="name" label="الاسم بالعربي" value={name} onChange={setName} placeholder="مثال: صالون ليلى بيوتي" />
        <Field name="nameEn" label="الاسم بالإنجليزي" value={nameEn} onChange={setNameEn} placeholder="Layla Beauty Salon" dir="ltr" />
      </Card>

      <Card title="نبذة قصيرة *" hint="سطرين عن الصالون — عربي وإنجليزي">
        <Area name="tagline" label="الوصف بالعربي" value={tagline} onChange={setTagline} placeholder="صالون نسائي في المعادي، شعر ومكياج وأظافر" />
        <Area name="taglineEn" label="الوصف بالإنجليزي" value={taglineEn} onChange={setTaglineEn} placeholder="A women's salon in Maadi: hair, makeup and nails" dir="ltr" />
      </Card>

      <Card title="بيانات التواصل *">
        <label className="block">
          <span className="mb-1 block text-[13px] font-extrabold text-soft">{translate(locale, "المنطقة")}</span>
          <AreaPicker areas={areas} initial={district} onChange={setDistrict} />
        </label>
        <Field name="whatsapp" label="رقم واتساب" value={whatsapp} onChange={(v) => setWhatsapp(toAsciiDigits(v))} placeholder={rule.placeholder} dir="ltr" hint={rule.hint} />
        <Field name="phone" label="رقم التليفون" value={phone} onChange={(v) => setPhone(toAsciiDigits(v))} placeholder={rule.placeholder} dir="ltr" />
      </Card>

      <Card title="صور الصالون *" hint="غلاف + لحد ٥ صور من المكان والشغل">
        <div className="flex flex-wrap gap-2">
          {cover ? (
            <div className="relative h-[76px] w-[76px] overflow-hidden rounded-xl bg-blush">
              <img src={cover} alt="" className="h-full w-full object-cover" />
              <button type="button" onClick={() => setCover("")} className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/55 text-white" aria-label={translate(locale, "حذف الغلاف")}>
                <IconClose size={9} />
              </button>
              <span className="absolute inset-x-0 bottom-0 bg-black/45 py-0.5 text-center text-[13px] font-bold text-white">{translate(locale, "غلاف")}</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => coverRef.current?.click()}
              className="flex h-[76px] w-[76px] flex-col items-center justify-center gap-1 rounded-xl border-[1.4px] border-dashed border-[rgba(139,92,246,.45)] bg-blush2 text-[13px] font-extrabold text-rosedeep"
            >
              {uploading === "cover" ? <span className="text-[13px] leading-tight">{translate(locale, "بنرفع…")}</span> : <><span className="text-[17px] leading-none">+</span><span className="text-[13px] leading-tight">{translate(locale, "غلاف")}</span></>}
            </button>
          )}
          {photos.map((p) => (
            <div key={p} className="relative h-[76px] w-[76px] overflow-hidden rounded-xl bg-blush">
              <img src={p} alt="" className="h-full w-full object-cover" />
              <button type="button" onClick={() => setPhotos((prev) => prev.filter((x) => x !== p))} className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/55 text-white" aria-label={translate(locale, "حذف الصورة")}>
                <IconClose size={9} />
              </button>
            </div>
          ))}
          {photos.length < 5 ? (
            <button
              type="button"
              onClick={() => photosRef.current?.click()}
              className="flex h-[76px] w-[76px] flex-col items-center justify-center gap-1 rounded-xl border-[1.4px] border-dashed border-[rgba(139,92,246,.45)] bg-blush2 text-[13px] font-extrabold text-rosedeep"
            >
              {uploading === "photos" ? <span className="text-[13px] leading-tight">{translate(locale, "بنرفع…")}</span> : <><span className="text-[17px] leading-none">+</span><span className="text-[13px] leading-tight">{translate(locale, "صورة")}</span></>}
            </button>
          ) : null}
        </div>
        <input ref={coverRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload(e.target.files, "cover")} />
        <input ref={photosRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => upload(e.target.files, "photos")} />
        {uploadError ? <div className="mt-1 text-[13px] font-bold text-danger">{translate(locale, uploadError)}</div> : null}
      </Card>

      <Card title="مكانك على الخريطة" hint="الدبوس ده مكان الصالون اللي بيظهر للعميلات">
        {ready ? (
          <LocationPicker
            label="مكان الصالون"
            hint="اسحبي الدبوس أو دوسي على الخريطة لحد مكان الصالون"
            initialAddress={pin.address}
            initialLat={pin.lat}
            initialLng={pin.lng}
            center={center}
            zoom={zoom}
            onPick={(p) => setPin({ address: p.address, lat: p.lat, lng: p.lng })}
          />
        ) : (
          <div className="h-[180px] rounded-xl bg-blush" />
        )}
      </Card>

      <Card
        title="خدماتك وأسعارك"
        hint={
          <>
            <T ar="السعر بـ" /> {money} <T ar="— العميلة بتدفع في الصالون، Touch مش بتاخد من العميلة حاجة" />
          </>
        }
      >
        <div className="space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="flex items-end gap-1.5">
              <label className="min-w-0 flex-1">
                <span className="mb-1 block text-[13px] font-extrabold text-muted">{translate(locale, "الخدمة")}</span>
                <input
                  value={r.name}
                  onChange={(e) => setRow(i, { name: e.target.value })}
                  placeholder="مثال: مكياج عروس"
                  className="h-[38px] w-full rounded-xl border border-line bg-card px-2.5 text-[13px] font-semibold outline-none focus:border-rose"
                />
              </label>
              <label className="w-[64px] shrink-0">
                <span className="mb-1 block text-[13px] font-extrabold text-muted">{money}</span>
                <input
                  value={r.price}
                  onChange={(e) => setRow(i, { price: e.target.value.replace(/[^\d]/g, "") })}
                  inputMode="numeric"
                  placeholder="350"
                  className="num h-[38px] w-full rounded-xl border border-line bg-card px-2 text-[13px] font-bold outline-none focus:border-rose"
                />
              </label>
              <label className="w-[58px] shrink-0">
                <span className="mb-1 block text-[13px] font-extrabold text-muted">{translate(locale, "دقيقة")}</span>
                <input
                  value={r.min}
                  onChange={(e) => setRow(i, { min: e.target.value.replace(/[^\d]/g, "") })}
                  inputMode="numeric"
                  placeholder="60"
                  className="num h-[38px] w-full rounded-xl border border-line bg-card px-2 text-[13px] font-bold outline-none focus:border-rose"
                />
              </label>
              {rows.length > 1 ? (
                <button type="button" onClick={() => setRows((prev) => prev.filter((_, idx) => idx !== i))} className="mb-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutralsoft text-soft" aria-label={translate(locale, "حذف الخدمة")}>
                  <IconClose size={10} />
                </button>
              ) : null}
            </div>
          ))}
        </div>
        {rows.length < 8 ? (
          <button type="button" onClick={() => setRows((prev) => [...prev, { name: "", price: "", min: "" }])} className="mt-2 h-[34px] w-full rounded-xl border border-line bg-card text-[13px] font-extrabold text-rosedeep">
            {translate(locale, "+ خدمة تانية")}
          </button>
        ) : null}
      </Card>

      <div className="rounded-xl bg-ambersoft p-2.5 text-[13px] leading-relaxed font-bold text-warn">
        {translate(locale, "بعد الإرسال بنراجع طلب الصالون وبنرد عليك في أقرب وقت. صفحته مش بتظهر للعميلات غير بعد الموافقة.")}
      </div>

      <Btn type="submit">{translate(locale, "إرسال طلب الصالون للمراجعة")}</Btn>
    </form>
  );
}

function Card({ title, hint, children }: { title: string; hint?: React.ReactNode; children: React.ReactNode }) {
  const locale = useLocale();
  return (
    <div className="rounded-[20px] bg-card p-3.5 shadow-soft">
      <div className="mb-2.5">
        <h3 className="text-[13px] font-bold">{translate(locale, title)}</h3>
        {hint ? (
          <p className="mt-0.5 text-[13px] font-semibold text-muted">{typeof hint === "string" ? translate(locale, hint) : hint}</p>
        ) : null}
      </div>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

function Field({
  name,
  label,
  value,
  onChange,
  placeholder,
  dir,
  hint,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  dir?: "ltr" | "rtl";
  hint?: string;
}) {
  const locale = useLocale();
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-extrabold text-soft">{translate(locale, label)}</span>
      <input
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder ? translate(locale, placeholder) : undefined}
        dir={dir}
        className="h-[40px] w-full rounded-xl border border-line bg-card px-3 text-[13px] font-semibold outline-none focus:border-rose"
      />
      {hint ? (
        <span className="mt-1 block text-[13px] font-semibold text-muted">
          <T ar={hint} />
        </span>
      ) : null}
    </label>
  );
}

function Area({
  name,
  label,
  value,
  onChange,
  placeholder,
  dir,
}: {
  name: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  dir?: "ltr" | "rtl";
}) {
  const locale = useLocale();
  return (
    <label className="block">
      <span className="mb-1 block text-[13px] font-extrabold text-soft">{translate(locale, label)}</span>
      <textarea
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={2}
        placeholder={placeholder ? translate(locale, placeholder) : undefined}
        dir={dir}
        className="w-full rounded-xl border border-line bg-card px-3 py-2.5 text-[13px] font-semibold outline-none focus:border-rose"
      />
    </label>
  );
}
