"use client";

import { useState, useTransition } from "react";
import { cancelOrderByCustomer } from "@/lib/shop-actions";
import { T } from "./t";

/**
 * Cancelling an order used to be one press, with no question and no reason, while
 * cancelling a booking already asked first. It asks now: a reason is required, and the
 * press is confirmed before anything is sent, because the quantities go back to the
 * seller's stock and the order cannot be reopened.
 */
export function CancelOrder({ id, collapsed = false, inline = false }: { id: string; collapsed?: boolean; inline?: boolean }) {
  // on a list of orders the form waits behind the button; on the order's own page it is the page
  const [open, setOpen] = useState(!collapsed);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (reason.trim().length < 3) {
      setError("اكتبي سبب الإلغاء الأول (٣ حروف على الأقل)");
      return;
    }
    setError(null);
    if (!window.confirm("تلغي الطلب ده؟ الكميات بترجع للمتجر والطلب مينفعش يترجع تاني.")) return;
    const fd = new FormData();
    fd.set("orderId", id);
    fd.set("reason", reason.trim());
    start(() => void cancelOrderByCustomer(fd));
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="h-9 w-full rounded-xl border border-line bg-card text-[12px] font-bold text-danger">
        <T ar="إلغاء الطلب" />
      </button>
    );
  }

  return (
    <form onSubmit={submit} className={inline ? "" : "mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft"}>
      <div className="text-[13px] font-bold"><T ar="تلغي الطلب" /></div>
      <p className="mt-0.5 text-[12px] font-semibold text-muted"><T ar="ينفع تلغي لحد ما الطلب يتشحن، والكميات بترجع للمخزون." /></p>
      <input
        value={reason}
        onChange={(e) => {
          setReason(e.target.value);
          if (error) setError(null);
        }}
        aria-invalid={error ? true : undefined}
        placeholder="سبب الإلغاء (مطلوب)"
        className={`mt-2 h-9 w-full rounded-xl border bg-card px-2 text-[13px] font-semibold outline-none focus:border-rose ${error ? "border-danger" : "border-line"}`}
      />
      {error ? (
        <p role="alert" className="mt-1 rounded-lg bg-dangersoft px-2 py-1 text-[12px] font-bold text-danger">{error}</p>
      ) : null}
      <button disabled={pending} className="mt-1.5 h-9 w-full rounded-xl border border-line bg-card text-[13px] font-bold text-danger disabled:opacity-60">
        {pending ? <T ar="بيلغي…" /> : <T ar="تأكيد الإلغاء" />}
      </button>
    </form>
  );
}
