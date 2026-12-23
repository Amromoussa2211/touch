"use client";

import { toAsciiDigits } from "@/lib/phone";

import { useActionState, useEffect, useRef, useState } from "react";
import { placeOrder } from "@/lib/shop-actions";
import { type ShopState } from "@/lib/shop";
import { Price } from "@/components/l10n";
import { T } from "@/components/t";
import Image from "next/image";

export function CheckoutForm({
  items,
  subtotal,
  deliveryFee,
  district,
  phone,
  instapayUrl,
}: {
  items: { id: string; name: string; qty: number; price: number }[];
  subtotal: number;
  deliveryFee: number;
  district: string;
  /** her own number, editable: the courier calls whoever she writes here */
  phone: string;
  /** the shop's InstaPay link, from the one setting in config */
  instapayUrl: string;
}) {
  const [state, action, pending] = useActionState<ShopState, FormData>(placeOrder, {});
  const [how, setHow] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const [pay, setPay] = useState<"COD" | "INSTAPAY">("COD");
  const e = state.errors ?? {};
  const fee = how === "DELIVERY" ? deliveryFee : 0;

  // A refused submit has to be visible. Before this, the server said "the address is
  // missing" under a field that sat off screen, so the button looked dead. Now the form
  // checks the same fields in the browser, says what is missing at the top, and puts the
  // cursor in the field that needs it.
  const addressRef = useRef<HTMLTextAreaElement | null>(null);
  const phoneRef = useRef<HTMLInputElement | null>(null);
  const [local, setLocal] = useState<{ address?: string; phone?: string } | null>(null);
  const addressError = local?.address ?? e.address;
  const phoneError = local?.phone ?? e.phone;

  function focusField(which: "address" | "phone") {
    const el = which === "address" ? addressRef.current : phoneRef.current;
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.focus({ preventScroll: true });
  }

  useEffect(() => {
    if (local?.address) focusField("address");
    else if (local?.phone) focusField("phone");
  }, [local]);

  // the server can still refuse for a reason only it knows: bring that field into view too
  useEffect(() => {
    if (e.address) focusField("address");
    else if (e.phone) focusField("phone");
  }, [e.address, e.phone]);

  function check(form: HTMLFormElement) {
    const missing: { address?: string; phone?: string } = {};
    if (how === "DELIVERY") {
      const address = String(new FormData(form).get("address") ?? "").trim();
      if (address.length < 6) missing.address = "العنوان ناقص · Delivery address is missing";
    }
    const phone = toAsciiDigits(String(new FormData(form).get("phone") ?? "")).replace(/\D/g, "");
    if (phone.length < 10) missing.phone = "رقم الموبايل ناقص أو مش صح · Delivery phone is missing or wrong";
    return Object.keys(missing).length ? missing : null;
  }

  return (
    <form
      action={action}
      className="px-[22px]"
      noValidate
      onSubmit={(ev) => {
        const missing = check(ev.currentTarget);
        if (missing) {
          ev.preventDefault();
          setLocal(missing);
          return;
        }
        setLocal(null);
      }}
    >
      {(addressError || phoneError) ? (
        <p role="alert" className="mt-3 rounded-xl bg-dangersoft px-3 py-2 text-[13px] font-bold text-danger">
          <T ar="الطلب مااتعملش — في بيانات ناقصة تحت" />
          <span className="mt-0.5 block text-[11px] font-semibold" dir="ltr">Nothing was submitted — a required field is missing below</span>
        </p>
      ) : null}
      <input type="hidden" name="fulfillment" value={how} />
      <input type="hidden" name="payment" value={pay} />

      <div className="mt-3 grid grid-cols-2 gap-2">
        {(["DELIVERY", "PICKUP"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setHow(k);
              setLocal(null);
            }}
            className={`rounded-2xl border px-3 py-3 text-[13px] font-bold ${how === k ? "border-rose bg-rosesoft text-ink" : "border-line bg-card text-ink2"}`}
          >
            {k === "DELIVERY" ? <T ar="توصيل للعنوان" /> : <T ar="استلام من البائع" />}
          </button>
        ))}
      </div>

      {how === "DELIVERY" ? (
        <label className="mt-3 block">
          <span className="text-[13px] font-bold text-ink"><T ar="العنوان" /></span>
          <textarea
            ref={addressRef}
            name="address"
            rows={3}
            aria-invalid={addressError ? true : undefined}
            aria-required
            defaultValue={district}
            placeholder="مثال: 12 شارع 9، المعادي، الدور 3، شقة 7"
            className={`mt-1 w-full rounded-xl border bg-card px-3 py-2 text-[13px] font-semibold text-ink outline-none placeholder:text-muted focus:border-rose ${addressError ? "border-danger" : "border-line"}`}
          />
          {addressError ? (
            <span role="alert" className="mt-1 block rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">
              {addressError}
            </span>
          ) : null}
        </label>
      ) : (
        <p className="mt-3 rounded-2xl bg-blush p-3 text-[13px] font-semibold text-ink2">
          <T ar="هتستلمي الطلب من البائع اللي باع المنتج، ومفيش رسوم توصيل." />
        </p>
      )}

      <label className="mt-3 block">
        <span className="text-[13px] font-bold text-ink">{how === "DELIVERY" ? <T ar="رقم الموبايل للتوصيل" /> : <T ar="رقم موبايلك للتواصل" />}</span>
        <input
          ref={phoneRef}
          name="phone"
          type="tel"
          aria-invalid={phoneError ? true : undefined}
          dir="ltr"
          inputMode="tel"
          defaultValue={phone}
          placeholder="01xxxxxxxxx"
          className={`num mt-1 h-[44px] w-full rounded-xl border bg-card px-3 text-[13px] font-semibold text-ink outline-none placeholder:text-muted focus:border-rose ${phoneError ? "border-danger" : "border-line"}`}
        />
        {phoneError ? (
          <span role="alert" className="mt-1 block rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">
            {phoneError}
          </span>
        ) : null}
      </label>

      <label className="mt-3 block">
        <span className="text-[13px] font-bold text-ink"><T ar="ملاحظة للطلب (اختياري)" /></span>
        <input
          name="note"
          className="mt-1 h-[44px] w-full rounded-xl border border-line bg-card px-3 text-[13px] font-semibold text-ink outline-none placeholder:text-muted focus:border-rose"
          placeholder="مثال: كلموني قبل التوصيل"
        />
      </label>
      <input type="hidden" name="addressNote" value="" />

      <div className="mt-4 rounded-2xl bg-card p-3 shadow-soft">
        <h3 className="text-[13px] font-bold text-ink"><T ar="طريقة الدفع" /></h3>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setPay("COD");
              setLocal(null);
            }}
            className={`rounded-2xl border px-3 py-2.5 text-center ${pay === "COD" ? "border-rose bg-rosesoft" : "border-line bg-card"}`}
          >
            <span className="block text-[13px] font-extrabold text-ink">{how === "DELIVERY" ? <T ar="كاش عند الاستلام" /> : <T ar="كاش عند الاستلام من البائع" />}</span>
            <span className="mt-0.5 block text-[12px] font-semibold text-muted">{how === "DELIVERY" ? <T ar="تدفعي للساعي وقت التسليم" /> : <T ar="تدفعي في مكان البائع وقت الاستلام" />}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPay("INSTAPAY");
              setLocal(null);
            }}
            className={`rounded-2xl border px-3 py-2.5 text-center ${pay === "INSTAPAY" ? "border-rose bg-rosesoft" : "border-line bg-card"}`}
          >
            <span className="block text-[13px] font-extrabold text-ink"><T ar="إنستا باي" /></span>
            <span className="mt-0.5 block text-[12px] font-semibold text-muted"><T ar="تحويل قبل الشحن" /></span>
          </button>
        </div>

        {pay === "INSTAPAY" ? (
          <div className="mt-2 rounded-xl bg-blush p-2.5">
            <a
              href={instapayUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="ادفعي بإنستا باي · Pay with InstaPay"
              className="flex h-[46px] items-center justify-center rounded-lg bg-white px-4 shadow-[0_6px_14px_-8px_rgba(58,24,32,.45)]"
            >
              {/* InstaPay's own logo, from instapay.eg, used as the button itself */}
              <Image src="/instapay.png" alt="InstaPay" width={340} height={57} className="h-[22px] w-auto" />
            </a>
            <div className="mt-1.5 text-center text-[12px] font-semibold leading-snug text-muted">
              <T ar="التحويل بيتم على إنستا باي بره التطبيق، في تاب جديد. مفيش حاجة بتتأكد أوتوماتيك." />
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-4 rounded-2xl bg-card p-3 shadow-soft">
        {items.map((i) => (
          <div key={i.id} className="flex items-center justify-between py-0.5 text-[13px] font-semibold text-ink2">
            <span className="truncate">{i.name} × {i.qty}</span>
            <span className="font-bold text-ink"><Price p={i.price * i.qty} /></span>
          </div>
        ))}
        <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-[13px] font-semibold text-ink2">
          <span>{how === "DELIVERY" ? <T ar="التوصيل" /> : <T ar="الاستلام" />}</span>
          <span className="font-bold text-ink">{fee ? <Price p={fee} /> : <T ar="مجاناً" />}</span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[15px] font-extrabold text-ink">
          <span><T ar="الإجمالي" /></span>
          <span className="text-rosedeep"><Price p={subtotal + fee} /></span>
        </div>
      </div>

      <p className="mt-3 rounded-2xl bg-blush p-3 text-[13px] font-semibold text-ink2">
        {pay === "INSTAPAY" ? (
          <T ar="بعد التحويل، الطلب بيفضل «مستني الدفع» لحد ما نتأكد إن الفلوس وصلت — مش بيتأكد لوحده. أول ما نتأكد هنشحنه ونبلغك." />
        ) : (
          how === "DELIVERY" ? (
            <T ar="الدفع كاش عند الاستلام. Touch مش بتقبض منك أونلاين ومفيش أي خصم من الكارت." />
          ) : (
            <T ar="الاستلام من مكان البائع، والدفع كاش وقت الاستلام. العنوان بالتفصيل بيوصلك في رسالة تأكيد الطلب." />
          )
        )}
      </p>

      {e.cart ? <p className="mt-2 rounded-xl bg-dangersoft px-3 py-2 text-[13px] font-bold text-danger">{e.cart}</p> : null}

      {/* the bar sits above the bottom nav, like the booking form's, so the one button that
          finishes the order is never half under the nav on a short page */}
      <div className="sticky bottom-[calc(74px+env(safe-area-inset-bottom))] z-[600] -mx-[22px] mt-4 border-t border-line bg-card px-[22px] py-3 shadow-[0_-8px_20px_-16px_rgba(58,34,41,.5)]">
      <button
        type="submit"
        disabled={pending}
        className="grad-rose flex h-[52px] w-full items-center justify-center rounded-2xl font-kufi text-[14.5px] font-bold text-white shadow-[0_12px_24px_-12px_rgba(109,63,214,.85)]"
      >
        {pending ? (
          <T ar="بنسجل الطلب…" />
        ) : pay === "INSTAPAY" ? (
          <T ar="أكدي الطلب — هحوّل على إنستا باي" />
        ) : (
          how === "DELIVERY" ? <T ar="أكدي الطلب — كاش عند الاستلام" /> : <T ar="أكدي الطلب — كاش وقت الاستلام" />
        )}
      </button>
      </div>
    </form>
  );
}
