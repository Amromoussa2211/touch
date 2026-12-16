"use client";

import { useTransition } from "react";
import { setOrderStatus } from "@/lib/shop-actions";
import { ORDER_STATUS_LABEL, nextOrderStatuses } from "@/lib/shop";
import { useLocale } from "./t";

/**
 * The next steps an order may take, as buttons.
 *
 * A free pick from every status let an order jump from "awaiting payment" to "shipped",
 * so the ladder decides what is offered: the server checks the same rule again, and only
 * the platform can confirm an InstaPay transfer.
 */
export function OrderStatusActions({
  orderId,
  status,
  method,
  admin = false,
}: {
  orderId: string;
  status: string;
  method: string;
  /** the platform confirms money; a salon only moves its own parcel */
  admin?: boolean;
}) {
  const [pending, start] = useTransition();
  const locale = useLocale();
  const next = nextOrderStatuses(status, method).filter((s) => admin || s !== "PAID");
  if (!next.length) return <span className="text-[13px] font-semibold opacity-40">—</span>;

  return (
    <div className="flex flex-wrap gap-1.5">
      {next.map((s) => (
        <button
          key={s}
          type="button"
          disabled={pending}
          onClick={() => start(() => void setOrderStatus(orderId, s))}
          className={
            s === "CANCELLED"
              ? "h-[30px] shrink-0 rounded-xl border border-line bg-card px-2 text-[12px] font-bold text-muted disabled:opacity-50"
              : "h-[30px] shrink-0 rounded-xl bg-rose px-2.5 text-[12px] font-bold text-white disabled:opacity-50"
          }
        >
          {locale === "en" ? ORDER_STATUS_LABEL[s].en : ORDER_STATUS_LABEL[s].ar}
        </button>
      ))}
    </div>
  );
}
