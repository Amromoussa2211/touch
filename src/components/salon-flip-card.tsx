"use client";

import { useState, type ReactNode } from "react";
import { T, useLocale } from "./t";
import { translate } from "@/lib/i18n";
import { IconFlip } from "./icons";

/**
 * The profile card on a salon or a free stylist: the front is who she is, the back
 * is her offers and the ways to reach her. Both faces share one grid cell, so the
 * card is always as tall as the taller face and nothing is ever clipped.
 * Tapping anywhere flips it; links inside keep working.
 */
export function SalonFlipCard({ front, back }: { front: ReactNode; back: ReactNode }) {
  const [flipped, setFlipped] = useState(false);
  const locale = useLocale();
  return (
    <div className="relative z-10 mx-[22px] -mt-8">
      <div
        role="button"
        tabIndex={0}
        aria-label={translate(locale, flipped ? "اقلب البطاقة" : "اقلب البطاقة للعروض والتواصل")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setFlipped((f) => !f);
          }
        }}
        onClick={() => setFlipped((f) => !f)}
        className="w-full cursor-pointer select-none text-right outline-none"
        style={{ perspective: "1200px" }}
      >
        <div
          className="grid transition-transform duration-500"
          style={{ transformStyle: "preserve-3d", transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
        >
          <div
            className={`[grid-area:1/1] rounded-[22px] bg-card p-3.5 shadow-card ${flipped ? "pointer-events-none" : ""}`}
            style={{ backfaceVisibility: "hidden" }}
            aria-hidden={flipped}
          >
            {front}
            <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-[13px] font-semibold text-muted">
              <span><T ar="اقلب البطاقة للعروض والتواصل" /></span>
              <span className="flex shrink-0 items-center gap-1 text-[13px] font-extrabold text-rosedeep">
                <IconFlip size={10} /> <T ar="اقلبي" />
              </span>
            </div>
          </div>

          <div
            className={`[grid-area:1/1] rounded-[22px] bg-card p-3.5 shadow-card ${flipped ? "" : "pointer-events-none"}`}
            style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
            aria-hidden={!flipped}
          >
            {back}
            <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-[13px] font-semibold text-muted">
              <span><T ar="اضغطي للرجوع لبيانات الصالون" /></span>
              <span className="flex shrink-0 items-center gap-1 text-[13px] font-extrabold text-rosedeep">
                <IconFlip size={10} /> <T ar="اقلبي" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
