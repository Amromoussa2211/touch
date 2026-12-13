"use client";

import { useActionState, useState } from "react";
import { placeOrder } from "@/lib/shop-actions";
import { type ShopState } from "@/lib/shop";
import { Price } from "@/components/l10n";
import { T } from "@/components/t";

export function CheckoutForm({
  items,
  subtotal,
  deliveryFee,
  district,
}: {
  items: { id: string; name: string; qty: number; price: number }[];
  subtotal: number;
  deliveryFee: number;
  district: string;
}) {
  const [state, action, pending] = useActionState<ShopState, FormData>(placeOrder, {});
  const [how, setHow] = useState<"DELIVERY" | "PICKUP">("DELIVERY");
  const e = state.errors ?? {};
  const fee = how === "DELIVERY" ? deliveryFee : 0;

  return (
    <form action={action} className="px-[22px]">
      <input type="hidden" name="fulfillment" value={how} />

      <div className="mt-3 grid grid-cols-2 gap-2">
        {(["DELIVERY", "PICKUP"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setHow(k)}
            className={`rounded-2xl border px-3 py-3 text-[13px] font-bold ${how === k ? "border-rose bg-rosesoft text-ink" : "border-line bg-card text-ink2"}`}
          >
            {k === "DELIVERY" ? <T ar="توصيل للعنوان" /> : <T ar="استلام من الصالون" />}
          </button>
        ))}
      </div>

      {how === "DELIVERY" ? (
        <label className="mt-3 block">
          <span className="text-[13px] font-bold text-ink"><T ar="العنوان" /></span>
          <textarea
            name="address"
            rows={3}
            defaultValue={district}
            placeholder="مثال: 12 شارع 9، المعادي، الدور 3، شقة 7"
            className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-2 text-[13px] font-semibold text-ink outline-none placeholder:text-muted focus:border-rose"
          />
          {e.address ? <span className="mt-1 block rounded-lg bg-dangersoft px-2 py-1 text-[13px] font-bold text-danger">{e.address}</span> : null}
        </label>
      ) : (
        <p className="mt-3 rounded-2xl bg-blush p-3 text-[13px] font-semibold text-ink2">
          <T ar="هتستلمي الطلب من الصالون اللي باع المنتج، ومفيش رسوم توصيل." />
        </p>
      )}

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
        {items.map((i) => (
          <div key={i.id} className="flex items-center justify-between py-0.5 text-[13px] font-semibold text-ink2">
            <span className="truncate">{i.name} × {i.qty}</span>
            <span className="font-bold text-ink"><Price p={i.price * i.qty} /></span>
          </div>
        ))}
        <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-[13px] font-semibold text-ink2">
          <span><T ar="التوصيل" /></span>
          <span className="font-bold text-ink">{fee ? <Price p={fee} /> : <T ar="مجاناً" />}</span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[15px] font-extrabold text-ink">
          <span><T ar="الإجمالي" /></span>
          <span className="text-rosedeep"><Price p={subtotal + fee} /></span>
        </div>
      </div>

      <p className="mt-3 rounded-2xl bg-blush p-3 text-[13px] font-semibold text-ink2">
        <T ar="الدفع كاش عند الاستلام. Touch مش بتقبض منك أونلاين ومفيش أي خصم من الكارت." />
      </p>

      {e.cart ? <p className="mt-2 rounded-xl bg-dangersoft px-3 py-2 text-[13px] font-bold text-danger">{e.cart}</p> : null}

      <button
        type="submit"
        disabled={pending}
        className="grad-rose mt-4 flex h-[52px] w-full items-center justify-center rounded-2xl font-kufi text-[14.5px] font-bold text-white shadow-[0_12px_24px_-12px_rgba(109,63,214,.85)]"
      >
        {pending ? <T ar="بنسجل الطلب…" /> : <T ar="أكدي الطلب — كاش عند الاستلام" />}
      </button>
    </form>
  );
}
