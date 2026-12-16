"use client";

import { useTransition } from "react";
import { removeCartItem, setCartQty } from "@/lib/shop-actions";
import { MAX_QTY_PER_PRODUCT } from "@/lib/shop";
import { Price } from "./l10n";
import { T } from "./t";

/** one cart line: the stepper and the remove button, both server-backed */
export function CartRow({
  item,
}: {
  item: { id: string; qty: number; product: { id: string; name: string; nameEn: string | null; price: number; stock: number; image: string } };
}) {
  const [pending, start] = useTransition();
  const step = (n: number) => start(() => void setCartQty(item.id, n));
  // the stepper stops at the lower of what is left and the per-order maximum
  const cap = Math.min(item.product.stock, MAX_QTY_PER_PRODUCT);
  return (
    <div className={`flex items-center gap-3 rounded-2xl bg-card p-2.5 shadow-soft ${pending ? "opacity-60" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.product.image} alt="" className="h-16 w-16 rounded-xl object-cover" />
      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 text-[13px] font-bold leading-snug text-ink">{item.product.name}</div>
        <div className="mt-0.5 text-[13px] font-bold text-rosedeep"><Price p={item.product.price} /></div>
        <div className="mt-1.5 flex items-center gap-2">
          <button type="button" onClick={() => step(item.qty - 1)} disabled={pending} className="tap44 h-[30px] w-[30px] rounded-lg bg-blush2 text-[15px] font-bold text-ink">−</button>
          <span className="num w-7 text-center text-[13px] font-bold text-ink">{item.qty}</span>
          <button type="button" onClick={() => step(item.qty + 1)} disabled={pending || item.qty >= cap} className="tap44 h-[30px] w-[30px] rounded-lg bg-blush2 text-[15px] font-bold text-ink disabled:text-muted">+</button>
          {item.qty >= cap ? (
            <span className="text-[13px] font-semibold text-muted">
              {item.product.stock <= MAX_QTY_PER_PRODUCT ? <T ar="آخر قطع" /> : <><T ar="أقصى كمية" /> {MAX_QTY_PER_PRODUCT}</>}
            </span>
          ) : null}
        </div>
      </div>
      <button type="button" onClick={() => start(() => void removeCartItem(item.id))} disabled={pending} className="tap44 shrink-0 self-start rounded-xl bg-blush px-2.5 py-1.5 text-[13px] font-bold text-danger">
        <T ar="شيل" />
      </button>
    </div>
  );
}
