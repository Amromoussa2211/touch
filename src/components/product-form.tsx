"use client";

import { useActionState, useState } from "react";
import { saveProduct } from "@/lib/shop-actions";
import { PRODUCT_CATEGORIES, CATEGORY_LABEL, type ShopState } from "@/lib/shop";
import { PhotoInput } from "./photo-input";
import { T } from "./t";

const PHOTOS = ["/photos/hair.jpg", "/photos/nails.jpg", "/photos/lavender.jpg", "/photos/spa.jpg", "/photos/makeup_face.jpg", "/photos/lashes.jpg"];

export type ProductValues = {
  id?: string; name?: string; nameEn?: string; description?: string; descriptionEn?: string;
  price?: number; stock?: number; category?: string; image?: string; isActive?: boolean; salonId?: string | null;
};

export function ProductForm({ mode, values, salons }: { mode: "new" | "edit"; values?: ProductValues; salons: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<ShopState, FormData>(saveProduct, {});
  const [image, setImage] = useState(values?.image ?? "");
  const [active, setActive] = useState(values?.isActive ?? true);
  // a product without a real photo is refused before it is sent, and again on the server
  const [photoError, setPhotoError] = useState<string | null>(null);
  // the admin form lists salons (so it can also make a platform product); the owner form never does
  const adminForm = salons.length > 0;
  const e = state.errors ?? {};

  const field = "mt-1 w-full rounded-xl border border-line bg-card px-3 py-2.5 text-[13px] font-semibold text-ink outline-none placeholder:text-muted focus:border-rose";
  const label = "text-[13px] font-bold text-ink";

  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (image) return;
        ev.preventDefault();
        setPhotoError("لازم صورة للمنتج — ارفعيها من معرض الموبايل أو الكاميرا.");
      }}
      className="space-y-3 px-[22px] pb-6"
    >
      {values?.id ? <input type="hidden" name="id" value={values.id} /> : null}
      <input type="hidden" name="image" value={image} />
      <input type="hidden" name="isActive" value={active ? "1" : "0"} />

      <label className="block">
        <span className={label}><T ar="اسم المنتج (عربي)" /></span>
        <input name="name" defaultValue={values?.name} className={field} placeholder="بوريه شعر طبيعي 20 بوصة" />
        {e.name ? <span className="mt-1 block rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">{e.name}</span> : null}
      </label>

      <label className="block">
        <span className={label}><T ar="الاسم بالإنجليزي (اختياري)" /></span>
        <input name="nameEn" defaultValue={values?.nameEn ?? ""} className={field} dir="ltr" />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className={label}><T ar="السعر (جنيه)" /></span>
          <input name="price" inputMode="decimal" defaultValue={values?.price ? values.price / 100 : ""} onFocus={(e) => e.currentTarget.select()} className={`${field} num`} placeholder="1200" />
          {e.price ? <span className="mt-1 block rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">{e.price}</span> : null}
        </label>
        <label className="block">
          <span className={label}><T ar="المخزون" /></span>
          <input name="stock" inputMode="numeric" defaultValue={values?.stock ?? ""} placeholder="0" onFocus={(e) => e.currentTarget.select()} className={`${field} num`} />
          {e.stock ? <span className="mt-1 block rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">{e.stock}</span> : null}
        </label>
      </div>

      <label className="block">
        <span className={label}><T ar="التصنيف" /></span>
        <select name="category" defaultValue={values?.category ?? "WIGS"} className={field}>
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABEL[c].ar}</option>
          ))}
        </select>
        {e.category ? <span className="mt-1 block rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">{e.category}</span> : null}
      </label>

      {salons.length ? (
        <label className="block">
          <span className={label}><T ar="المنتج تابع لمين؟" /></span>
          <select name="salonId" defaultValue={values?.salonId ?? ""} className={field}>
            <option value="">Touch (منتج المنصة)</option>
            {salons.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
      ) : null}

      <label className="block">
        <span className={label}><T ar="الوصف" /></span>
        <textarea name="description" rows={3} defaultValue={values?.description} className={field} />
        {e.description ? <span className="mt-1 block rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">{e.description}</span> : null}
      </label>

      <label className="block">
        <span className={label}><T ar="الوصف بالإنجليزي (اختياري)" /></span>
        <textarea name="descriptionEn" rows={2} defaultValue={values?.descriptionEn ?? ""} className={field} dir="ltr" />
      </label>

      <div>
        <PhotoInput
          value={image}
          onChange={(url) => {
            setImage(url);
            if (url) setPhotoError(null);
          }}
          label={<T ar="الصورة" />}
          hint={<T ar="لازم صورة للمنتج، من معرض الموبايل أو من الكاميرا. بتتصغّر هنا قبل الرفع، فمش هتفشل بسبب الحجم." />}
        />
        {photoError ? <div className="mt-1 text-[13px] font-bold text-danger">{photoError}</div> : null}
        {e.image ? <div className="mt-1 rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">{e.image}</div> : null}
        <div className="mt-2 text-[13px] font-bold text-soft"><T ar="أو اختاري صورة جاهزة" /></div>
        <div className="mt-1 flex gap-2 overflow-x-auto pb-1">
          {PHOTOS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setImage(p);
                setPhotoError(null);
              }}
              className={`shrink-0 overflow-hidden rounded-xl border-2 ${image === p ? "border-rose" : "border-transparent"}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p} alt="" className="h-16 w-16 object-cover" />
            </button>
          ))}
        </div>
      </div>

      <button type="button" onClick={() => setActive((a) => !a)} className="flex w-full items-center justify-between rounded-xl border border-line bg-card px-3 py-2.5">
        <span className="text-[13px] font-bold text-ink">{adminForm ? <T ar="ظاهر في المتجر" /> : <T ar="ظاهر في صفحة صالونك" />}</span>
        <span className={`h-6 w-11 rounded-full p-0.5 transition-colors ${active ? "bg-rose" : "bg-line"}`}>
          <span className={`block h-5 w-5 rounded-full bg-white transition-transform ${active ? "-translate-x-5" : ""}`} />
        </span>
      </button>

      {state.ok ? <p className="rounded-xl bg-oksoft px-3 py-2 text-[13px] font-bold text-ok"><T ar="اتحفظ." /></p> : null}

      <button type="submit" disabled={pending} className="grad-rose flex h-[50px] w-full items-center justify-center rounded-2xl font-kufi text-[14px] font-bold text-white">
        {pending ? <T ar="بيتحفظ…" /> : mode === "new" ? <T ar="أضيفي المنتج" /> : <T ar="احفظي التعديل" />}
      </button>
    </form>
  );
}
