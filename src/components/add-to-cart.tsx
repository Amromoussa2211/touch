"use client";

import { useState, useTransition } from "react";
import { addToCart } from "@/lib/shop-actions";
import { MAX_QTY_PER_PRODUCT } from "@/lib/shop";
import { T, useLocale } from "./t";

/** the product page's one action: put it in the cart, or say honestly why not */
export function AddToCart({ productId, stock }: { productId: string; stock: number }) {
  const [qty, setQty] = useState(1);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const locale = useLocale();
  const soldOut = stock <= 0;
  // the stepper stops at the lower of what is left and the per-order maximum
  const cap = Math.min(stock, MAX_QTY_PER_PRODUCT);

  const add = () =>
    start(async () => {
      const r = await addToCart(productId, qty);
      setMsg({ ok: r.ok, text: r.message ?? "" });
    });

  return (
    <div>
      {soldOut ? (
        <div className="rounded-2xl border border-line bg-blush2 px-4 py-3 text-center text-[13px] font-bold text-muted">
          <T ar="المنتج ده خلص من المخزون — مش متاح للحجز دلوقتي." />
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <div className="flex h-[46px] items-center gap-1 rounded-2xl border border-line bg-card px-2">
              <button
                type="button"
                aria-label={locale === "en" ? "less" : "أقل"}
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="tap44 h-[34px] w-[34px] rounded-xl bg-blush2 text-[16px] font-bold text-ink"
              >
                −
              </button>
              <span className="num w-8 text-center text-[14px] font-bold text-ink">{qty}</span>
              <button
                type="button"
                aria-label={locale === "en" ? "more" : "أكتر"}
                onClick={() => setQty((q) => Math.min(cap, q + 1))}
                className="tap44 h-[34px] w-[34px] rounded-xl bg-blush2 text-[16px] font-bold text-ink"
              >
                +
              </button>
            </div>
            <button
              type="button"
              onClick={add}
              disabled={pending}
              className="grad-rose flex h-[46px] flex-1 items-center justify-center rounded-2xl font-kufi text-[14px] font-bold text-white shadow-[0_12px_24px_-12px_rgba(109,63,214,.85)]"
            >
              {pending ? <T ar="بينزل في السلة…" /> : <T ar="ضيفي للسلة" />}
            </button>
          </div>
          <p className="num mt-2 text-[13px] font-semibold text-muted">
            <T ar="متاح" /> {stock} <T ar="قطعة" />
            {stock > MAX_QTY_PER_PRODUCT ? <> · <T ar="أقصى كمية" /> {MAX_QTY_PER_PRODUCT}</> : null}
          </p>
        </>
      )}
      {msg ? (
        <p className={`mt-2 rounded-xl px-3 py-2 text-[13px] font-bold ${msg.ok ? "bg-oksoft text-ok" : "bg-dangersoft text-danger"}`}>
          {msg.text}
        </p>
      ) : null}
      {msg?.ok ? (
        <a href="/cart" className="mt-2 block rounded-xl bg-blush px-3 py-2 text-center text-[13px] font-bold text-ink2">
          <T ar="روحي للسلة" />
        </a>
      ) : null}
    </div>
  );
}
