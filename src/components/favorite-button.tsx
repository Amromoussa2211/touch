"use client";

import { useTransition, useState } from "react";
import { toggleFavorite } from "@/lib/customer-actions";
import { useLocale } from "./t";
import { translate } from "@/lib/i18n";

/** the heart on a salon, stylist, spa or product card: tap to save, tap again to remove */
export function FavoriteButton({
  targetType,
  targetId,
  saved = false,
  className = "",
}: {
  targetType: "SALON" | "STYLIST" | "SPA" | "PRODUCT";
  targetId: string;
  saved?: boolean;
  className?: string;
}) {
  const [on, setOn] = useState(saved);
  const [pending, start] = useTransition();
  // the heart is an icon: what a screen reader reads is the label, so it follows the language
  const locale = useLocale();

  return (
    <button
      type="button"
      aria-label={translate(locale, on ? "شيل من المفضلة" : "ضيفي للمفضلة")}
      aria-pressed={on}
      disabled={pending}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        start(async () => {
          const r = await toggleFavorite({ targetType, targetId });
          setOn(!!r.saved);
        });
      }}
      className={`grid tap44 h-9 w-9 place-items-center rounded-full bg-card/90 text-[15px] shadow-soft transition-transform active:scale-90 ${className}`}
    >
      <span className={on ? "text-rose" : "text-soft"}>{on ? "♥" : "♡"}</span>
    </button>
  );
}
