"use client";

import { useTransition } from "react";
import { setOrderStatus } from "@/lib/shop-actions";
import { ORDER_STATUS_LABEL, ORDER_STATUSES } from "@/lib/shop";
import { useLocale } from "./t";

export function OrderStatusSelect({ orderId, status }: { orderId: string; status: string }) {
  const [pending, start] = useTransition();
  const locale = useLocale();
  return (
    <select
      defaultValue={status}
      disabled={pending}
      onChange={(e) => start(() => void setOrderStatus(orderId, e.target.value))}
      className="h-[34px] rounded-xl border border-line bg-card px-2 text-[13px] font-bold text-ink"
    >
      {ORDER_STATUSES.map((s) => (
        <option key={s} value={s}>{locale === "en" ? ORDER_STATUS_LABEL[s].en : ORDER_STATUS_LABEL[s].ar}</option>
      ))}
    </select>
  );
}
