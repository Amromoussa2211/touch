"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { T, useLocale } from "./t";
import { translate } from "@/lib/i18n";
import { IconFlip } from "./icons";

/**
 * The profile card on a salon or a free stylist: the front is who she is, the back
 * is her offers and the ways to reach her.
 *
 * Both faces used to sit in one grid cell, so the card was always as tall as the
 * taller face: the front carried about 250px of empty card under its last line,
 * which reads as a broken card. Now the card is as tall as the face it is showing.
 * The turn is two-phase: the card rotates to edge-on, the face swaps while nothing
 * is visible, and it rotates back, so a face never has to stretch to match the
 * other and nothing jumps in view while it turns.
 *
 * The card starts below the cover photo with a gap. It used to ride up over the
 * hero by 32px, which read as the card eating into the header image.
 */
export function SalonFlipCard({
  front,
  back,
  kind = "salon",
  autoFlipMs,
}: {
  front: ReactNode;
  back: ReactNode;
  /** the component draws the card for a salon and for a freelance stylist; only the
   *  wording of the way back differs, and the page already knows which one it is */
  kind?: "salon" | "stylist";
  /** turns the card over on its own, for a page where nobody is tapping yet; the first
   *  tap (or key) stops the timer so the reader keeps control of the face */
  autoFlipMs?: number;
}) {
  const seller = kind === "stylist" ? "الكوافيرة" : "الصالون";
  const [flipped, setFlipped] = useState(false);
  const [edge, setEdge] = useState(false);
  const busy = useRef(false);
  const locale = useLocale();

  const flip = useCallback(() => {
    if (busy.current) return;
    busy.current = true;
    setEdge(true);
    window.setTimeout(() => {
      setFlipped((f) => !f);
      setEdge(false);
    }, 200);
    window.setTimeout(() => {
      busy.current = false;
    }, 420);
  }, []);

  // the auto turn is opt-in per page, and it gives way to the reader the moment they touch it
  const [auto, setAuto] = useState(Boolean(autoFlipMs));
  useEffect(() => {
    if (!auto || !autoFlipMs) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(flip, autoFlipMs);
    return () => window.clearInterval(id);
  }, [auto, autoFlipMs, flip]);

  return (
    <div className="relative z-10 mx-[clamp(8px,2.6vw,28px)] mt-4">
      <div
        role="button"
        tabIndex={0}
        aria-label={translate(locale, flipped ? `ارجعي لبيانات ${seller}` : "اقلب البطاقة للعروض والتواصل")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setAuto(false);
            flip();
          }
        }}
        onClick={() => {
          setAuto(false);
          flip();
        }}
        className="w-full cursor-pointer select-none text-right outline-none"
        style={{ perspective: "1200px" }}
      >
        <div
          className="transition-transform duration-200 ease-in"
          style={{ transform: edge ? "rotateY(90deg)" : "rotateY(0deg)", transformStyle: "preserve-3d" }}
        >
          <div className="rounded-[22px] bg-card p-3.5 shadow-card">
            {flipped ? back : front}
            <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-[13px] font-semibold text-muted">
              <span>
                <T ar={flipped ? `اضغطي للرجوع لبيانات ${seller}` : "اقلب البطاقة للعروض والتواصل"} />
              </span>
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
