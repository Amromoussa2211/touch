"use client";

import { useTransition } from "react";
import { cancelBooking } from "@/lib/booking-actions";
import { T } from "./t";

/** one tap used to kill an appointment: the same window.confirm the app already uses for deletes */
export function CancelBooking({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!window.confirm("تلغي الحجز ده؟ الميعاد هيتفضى ومش هتقدري ترجعيه تاني.")) return;
        const fd = new FormData();
        fd.set("id", id);
        start(() => void cancelBooking(fd));
      }}
      className="h-9 w-full rounded-xl border border-line bg-card text-[13px] font-bold text-soft disabled:opacity-50"
    >
      {pending ? <T ar="بيلغي…" /> : <T ar="إلغاء الحجز" />}
    </button>
  );
}
