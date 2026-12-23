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

const SPECIALTIES = ["شعر", "مكياج", "رموش", "أظافر", "حواجب", "عروس", "صبغة", "استشوار", "كيراتين"];
const PLACES = [
  { key: "HER_PLACE", label: "عندي في مكاني" },
  { key: "CUSTOMER_PLACE", label: "بروح للعميلة" },
  { key: "BOTH", label: "الاتنين" },
];

type Row = { name: string; price: string; min: string };

/** what a half-filled form looks like while it is being kept for her */
type Draft = {
  name: string;
  whatsapp: string;
  bio: string;
  district: string;
  specialties: string[];
  photos: string[];
  avatar: string;
  place: string;
  rows: Row[];
  address: string;
  lat: number | null;
  lng: number | null;
};

// the draft belongs to one account, never to the browser: the key carries her id, so the next
// person to open this form on the same phone cannot inherit her name, number or photos
const DRAFT_KEY = "touch_stylist_draft";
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

export function StylistForm({
  draftScope,
  defaults,
  allowedPlaces,
  country,
  areas,
  currency,
  center,
  zoom,
  serverError,
}: {
  /** the signed-in account: the draft key carries it so it is never shared across accounts */
  draftScope: string;
  defaults?: { name: string; district: string; whatsapp: string; bio: string; specialties: string[]; photos: string[]; avatarUrl?: string | null; servicePlace: string; services: Row[]; address?: string; lat?: number; lng?: number };
  allowedPlaces: string[];
  /** her market: the phone shape, the areas, the currency and where the map opens */
  country: string;
  areas: string[];
  currency: Currency;
  center: [number, number];
  zoom: number;
  /** the server's refusal, already in words: it is shown with the client's own list */
  serverError?: string;
}) {
  const [specialties, setSpecialties] = useState<string[]>(defaults?.specialties ?? []);
  const [photos, setPhotos] = useState<string[]>(defaults?.photos ?? []);
  const [avatar, setAvatar] = useState<string>(defaults?.avatarUrl ?? "");
  const [avatarBusy, setAvatarBusy] = useState(false);
  const avatarRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>(defaults?.services?.length ? defaults.services : [{ name: "", price: "", min: "" }]);
  const [place, setPlace] = useState(defaults?.servicePlace ?? allowedPlaces[0] ?? "HER_PLACE");
  const [district, setDistrict] = useState(defaults?.district ?? areas[0] ?? "");
  const locale = useLocale();
  const rule = PHONE_RULES[country] ?? PHONE_RULES.EG;
  const money = CURRENCIES[currency]?.[locale] ?? currency;
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(defaults?.name ?? "");
  const [whatsapp, setWhatsapp] = useState(defaults?.whatsapp ?? "");
  const [bio, setBio] = useState(defaults?.bio ?? "");
  const [pin, setPin] = useState<{ address: string; lat: number | null; lng: number | null }>({
    address: defaults?.address ?? "",
    lat: defaults?.lat ?? null,
    lng: defaults?.lng ?? null,
  });
  // the map is mounted once the draft has been read, so it opens on the pin she had
  const [ready, setReady] = useState(false);
  const [showMissing, setShowMissing] = useState(false);

  // A refused submit used to cost her the whole form: the page came back from a redirect with
  // nothing in it. Everything she types is kept here, and read back on the way in.
  useEffect(() => {
    try {
      // an unscoped draft from before this change is dropped, not migrated: it cannot be
      // proven to belong to whoever is signing in now
      window.localStorage.removeItem(DRAFT_KEY);
      const raw = window.localStorage.getItem(draftKeyFor(draftScope));
      const d = raw ? (JSON.parse(raw) as Partial<Draft>) : null;
      // her saved application wins when there is one, unless the server just refused this
      // attempt, in which case what she typed is the truth
      if (d && (serverError || !defaults)) {
        if (typeof d.name === "string") setName(d.name);
        if (typeof d.whatsapp === "string") setWhatsapp(d.whatsapp);
        if (typeof d.bio === "string") setBio(d.bio);
        if (typeof d.district === "string" && d.district) setDistrict(d.district);
        if (Array.isArray(d.specialties)) setSpecialties(d.specialties);
        if (Array.isArray(d.photos)) setPhotos(d.photos);
        if (typeof d.avatar === "string") setAvatar(d.avatar);
        if (typeof d.place === "string" && allowedPlaces.includes(d.place)) setPlace(d.place);
        if (Array.isArray(d.rows) && d.rows.length) setRows(d.rows);
        if (typeof d.address === "string" || typeof d.lat === "number") {
          setPin({ address: d.address ?? "", lat: d.lat ?? null, lng: d.lng ?? null });
        }
      }
    } catch {
      // a browser that refuses storage simply keeps the form in memory
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!ready) return;
    const draft: Draft = { name, whatsapp, bio, district, specialties, photos, avatar, place, rows, address: pin.address, lat: pin.lat, lng: pin.lng };
    try {
      window.localStorage.setItem(draftKeyFor(draftScope), JSON.stringify(draft));
    } catch {
      // storage full or blocked: the form still works, it just will not survive a reload
    }
  }, [ready, draftScope, name, whatsapp, bio, district, specialties, photos, avatar, place, rows, pin]);

  const places = PLACES.filter((p) => allowedPlaces.includes(p.key));

  function toggleSpecialty(s: string) {
    setSpecialties((prev) => (prev.includes(s) ? prev.filter((x) => x !== s) : prev.length >= 5 ? prev : [...prev, s]));
  }

  function setRow(i: number, patch: Partial<Row>) {
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  }

  async function uploadAvatar(files: FileList | null) {
    if (!files?.length) return;
    setUploadError(null);
    setAvatarBusy(true);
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
      setAvatar((data.urls as string[])[0] ?? "");
    } catch {
      setUploadError("الرفع فشل، جرّبي تاني");
    } finally {
      setAvatarBusy(false);
      if (avatarRef.current) avatarRef.current.value = "";
    }
  }

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setUploadError(null);
    setUploading(true);
    try {
      const body = new FormData();
      Array.from(files)
        .slice(0, 6 - photos.length)
        .forEach((f) => body.append("files", f));
      const res = await fetch("/api/uploads", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(
          data.error === "size" ? "الصورة أكبر من ٥ ميجا" : data.error === "type" ? "الملف لازم يكون صورة JPG أو PNG" : "الرفع فشل، جرّبي تاني",
        );
        return;
      }
      setPhotos((prev) => [...prev, ...(data.urls as string[])].slice(0, 6));
    } catch {
      setUploadError("الرفع فشل، جرّبي تاني");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  const filledServices = rows.filter((r) => r.name.trim() && Number(r.price) > 0 && Number(r.min) >= 10);

  // the same requirements the action enforces, checked here first: a form that is missing
  // something is never sent, so nothing is lost and the list can name only what is missing
  function collectMissing(): string[] {
    const out: string[] = [];
    if (name.trim().length < 3) out.push("اكتبي اسمك كامل (٣ حروف على الأقل)");
    if (!district) out.push("اختاري منطقتك");
    if (!phoneOk(whatsapp, country)) out.push("اكتبي رقم واتساب صح لبلدك");
    if (bio.trim().length < 20) out.push("النبذة قصيرة جداً — ٢٠ حرف على الأقل");
    if (!specialties.length) out.push("اختاري تخصص واحد على الأقل");
    if (!photos.length) out.push("لازم صورة واحدة على الأقل من شغلك");
    if (!filledServices.length) out.push("ضيفي خدمة واحدة على الأقل بسعر ومدة صح");
    if (pin.lat == null || pin.lng == null) out.push("حددي مكانك على الخريطة");
    return out;
  }
  const missing = showMissing ? collectMissing() : [];

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    // the draft is not cleared here: passing these checks does not mean the server took it, and
    // the draft is exactly what a refused submit needs. It is cleared on the status page instead.
    if (collectMissing().length) {
      e.preventDefault();
      setShowMissing(true);
    }
  }

  return (
    <form action={submitStylistApplication} onSubmit={onSubmit} className="space-y-3 px-[22px] pb-8">
      <input type="hidden" name="specialties" value={JSON.stringify(specialties)} />
      <input type="hidden" name="photos" value={JSON.stringify(photos)} />
      <input type="hidden" name="avatar" value={avatar} />
      <input type="hidden" name="servicePlace" value={place} />
      <input
        type="hidden"
        name="services"
        value={JSON.stringify(filledServices.map((r) => ({ name: r.name, price: Number(r.price), min: Number(r.min) })))}
      />

      <Card title="صورتك" hint="دي اللي هتظهر في نتايج البحث وخطوة اختيار الكوافيرة وصفحتك">
        <div className="flex items-center gap-3">
          <div className="relative h-[92px] w-[92px] shrink-0 overflow-hidden rounded-2xl bg-blush2">
            {avatar ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={avatar} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setAvatar("")}
                  className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/55 text-white"
                  aria-label={translate(locale, "حذف الصورة")}
                >
                  <IconClose size={9} />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => avatarRef.current?.click()}
                className="flex h-full w-full flex-col items-center justify-center gap-1 border-[1.4px] border-dashed border-[rgba(139,92,246,.45)] text-[13px] font-extrabold text-rosedeep"
              >
                {avatarBusy ? translate(locale, "بنرفع…") : <>+<span>{translate(locale, "صورتك")}</span></>}
              </button>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-semibold text-muted">
              {translate(locale, "صورة واضحة ليكي وحدك، مربعة أفضل. لو مكتبتيش صورة، هيظهر أول حرف من اسمك.")}
            </div>
            {avatar ? (
              <button type="button" onClick={() => avatarRef.current?.click()} className="mt-2 h-[32px] rounded-xl border border-line bg-card px-3 text-[13px] font-extrabold text-rosedeep">
                {avatarBusy ? translate(locale, "بنرفع…") : translate(locale, "تغيير الصورة")}
              </button>
            ) : null}
          </div>
        </div>
        <input ref={avatarRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => uploadAvatar(e.target.files)} />
      </Card>

      <Card title="بياناتك" hint="الاسم اللي العميلات هيشوفوه" required>
        <label className="block">
          <span className="mb-1 block text-[13px] font-extrabold text-soft">{translate(locale, "الاسم (مطلوب)")}</span>
          <input
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={translate(locale, "مثال: نور الهدى")}
            className="h-[40px] w-full rounded-xl border border-line bg-card px-3 text-[13px] font-semibold outline-none focus:border-rose"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-[13px] font-extrabold text-soft">{translate(locale, "المنطقة (مطلوب)")}</span>
          <AreaPicker areas={areas} initial={district} onChange={setDistrict} />
        </label>
        <label className="block">
          <span className="mb-1 block text-[13px] font-extrabold text-soft">{translate(locale, "رقم واتساب (مطلوب)")}</span>
          <input
            name="whatsapp"
            value={whatsapp}
            onChange={(e) => setWhatsapp(toAsciiDigits(e.target.value))}
            placeholder={rule.placeholder}
            inputMode="tel"
            dir="ltr"
            className="h-[40px] w-full rounded-xl border border-line bg-card px-3 text-[13px] font-semibold outline-none focus:border-rose"
          />
          <span className="mt-1 block text-[13px] font-semibold text-muted"><T ar={rule.hint} /></span>
        </label>
        <label className="block">
          <span className="mb-1 block text-[13px] font-extrabold text-soft">{translate(locale, "نبذة عنك (مطلوب)")}</span>
          <textarea
            name="bio"
            rows={4}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder={translate(locale, "اكتبي خبرتك، شغلك بيتميز بإيه، والمنطقة اللي بتخدمي فيها…")}
            className="w-full rounded-xl border border-line bg-card px-3 py-2.5 text-[13px] font-semibold outline-none focus:border-rose"
          />
        </label>
      </Card>

      <Card title="بتشتغلي في إيه؟" hint="اختاري لحد ٥ تخصصات" required>
        <div className="flex flex-wrap gap-1.5">
          {SPECIALTIES.map((s) => {
            const on = specialties.includes(s);
            return (
              <button
                key={s}
                type="button"
                onClick={() => toggleSpecialty(s)}
                className={`flex h-[32px] items-center gap-1 rounded-full px-3 text-[13px] font-bold ${
                  on ? "bg-sel text-selfg" : "border border-line bg-card text-soft"
                }`}
              >
                {on ? <IconCheck size={10} /> : null}
                {translate(locale, s)}
              </button>
            );
          })}
        </div>
      </Card>

      <Card title="صور شغلك" hint="لازم صورة واحدة على الأقل — دي اللي بتقنع العميلة" required>
        <div className="flex flex-wrap gap-2">
          {photos.map((p) => (
            <div key={p} className="relative h-[76px] w-[76px] overflow-hidden rounded-xl bg-blush">
              <img src={p} alt="" className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => setPhotos((prev) => prev.filter((x) => x !== p))}
                className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/55 text-white"
                aria-label={translate(locale, "حذف الصورة")}
              >
                <IconClose size={9} />
              </button>
            </div>
          ))}
          {photos.length < 6 ? (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex h-[76px] w-[76px] flex-col items-center justify-center gap-1 rounded-xl border-[1.4px] border-dashed border-[rgba(139,92,246,.45)] bg-blush2 text-[13px] font-extrabold text-rosedeep"
            >
              {uploading ? (
                <span className="text-[13px] leading-tight">{translate(locale, "بنرفع…")}</span>
              ) : (
                <>
                  <span className="text-[17px] leading-none">+</span>
                  <span className="text-[13px] leading-tight">{translate(locale, "صورة")}</span>
                </>
              )}
            </button>
          ) : null}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => upload(e.target.files)}
        />
        {uploadError ? <div className="mt-2 text-[13px] font-bold text-danger">{translate(locale, uploadError)}</div> : null}
      </Card>

      <Card
        title="خدماتك وأسعارك"
        required
        hint={
          <>
            <T ar="السعر بـ" /> {money} <T ar="— العميلة بتدفعلك انتي في الآخر، Touch مش بتاخد من العميلة حاجة" />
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
                  placeholder={translate(locale, "مثال: مكياج عروس")}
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
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.filter((_, idx) => idx !== i))}
                  className="mb-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-neutralsoft text-soft"
                  aria-label={translate(locale, "حذف الخدمة")}
                >
                  <IconClose size={10} />
                </button>
              ) : null}
            </div>
          ))}
        </div>
        {rows.length < 8 ? (
          <button
            type="button"
            onClick={() => setRows((prev) => [...prev, { name: "", price: "", min: "" }])}
            className="mt-2 h-[34px] w-full rounded-xl border border-line bg-card text-[13px] font-extrabold text-rosedeep"
          >
            {translate(locale, "+ خدمة تانية")}
          </button>
        ) : null}
      </Card>

      <Card title="مكانك على الخريطة" hint="الدبوس ده مكانك اللي بيظهر للعميلات — اسحبيه أو دوسي على الخريطة" required>
        {ready ? (
          <LocationPicker
            label="مكانك"
            hint="مكانك مش بيتبعت لحد — العميلات بيشوفوا المنطقة والمسافة"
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

      <Card title="بتقدمي الخدمة فين؟" hint="ده اللي هيظهر في صفحتك">
        <div className="flex flex-wrap gap-1.5">
          {places.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPlace(p.key)}
              className={`h-[34px] rounded-full px-3 text-[13px] font-bold ${
                place === p.key ? "bg-sel text-selfg" : "border border-line bg-card text-soft"
              }`}
            >
              {translate(locale, p.label)}
            </button>
          ))}
        </div>
      </Card>

      {serverError || missing.length ? (
        <div className="rounded-xl bg-dangersoft p-2.5">
          {serverError ? (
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

      <div className="rounded-xl bg-ambersoft p-2.5 text-[13px] leading-relaxed font-bold text-warn">
        {translate(locale, "بعد الإرسال بنراجع طلبك وبنرد عليك في أقرب وقت. صفحتك مش بتظهر للعميلات غير بعد الموافقة.")}
      </div>

      <Btn type="submit">{translate(locale, "إرسال الطلب للمراجعة")}</Btn>
    </form>
  );
}

function Card({ title, hint, required, children }: { title: string; hint?: React.ReactNode; required?: boolean; children: React.ReactNode }) {
  const locale = useLocale();
  return (
    <div className="rounded-[20px] bg-card p-3.5 shadow-soft">
      <div className="mb-2.5">
        <h3 className="flex items-center gap-1.5 text-[13px] font-bold">
          {translate(locale, title)}
          {required ? (
            <span className="rounded bg-rosesoft px-1.5 py-0.5 text-[11px] font-extrabold text-rosedeep"><T ar="مطلوب" /></span>
          ) : null}
        </h3>
        {hint ? (
          <p className="mt-0.5 text-[13px] font-semibold text-muted">{typeof hint === "string" ? translate(locale, hint) : hint}</p>
        ) : null}
      </div>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}
