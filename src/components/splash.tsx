"use client";

import { useEffect, useState } from "react";
import { T, useLocale } from "@/components/t";
import { dirOf } from "@/lib/i18n";

const SEEN_KEY = "touch_splash_seen";
const HOLD_MS = 800; // how long the splash stays before it fades (kept short: it used to hold LCP for 2.6s)
const FADE_MS = 550;

/**
 * Brand splash shown once per browser session, on top of whatever screen loaded.
 * Pure CSS animation, no libraries. Timers are cleared on unmount.
 */
export function Splash() {
  const [phase, setPhase] = useState<"hidden" | "in" | "out">("hidden");
  const locale = useLocale();
  const version = process.env.NEXT_PUBLIC_APP_VERSION ?? "1.0.0";

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {
      seen = false;
    }
    if (seen) return;

    const raf = requestAnimationFrame(() => setPhase("in"));
    const outTimer = window.setTimeout(() => setPhase("out"), HOLD_MS);
    const doneTimer = window.setTimeout(() => {
      setPhase("hidden");
      try {
        sessionStorage.setItem(SEEN_KEY, "1");
      } catch {
        /* private mode: show it again next time, nothing breaks */
      }
    }, HOLD_MS + FADE_MS);

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(outTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  if (phase === "hidden") return null;

  return (
    <div
      aria-hidden
      dir={dirOf(locale)}
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center bg-[#200F17] transition-opacity duration-500 ${
        phase === "out" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* logo: fade in + scale, then a slow breathing loop */}
      <div className="splash-logo flex h-[104px] w-[104px] items-center justify-center rounded-[30px] bg-[#BC637C] shadow-[0_24px_60px_-24px_rgba(188,99,124,.85)]">
        <span className="font-kufi text-[52px] leading-none font-bold text-white">T</span>
      </div>

      <h1 dir="ltr" className="splash-title mt-7 font-kufi text-[34px] font-bold tracking-[0.06em] text-white">Touch</h1>
      <div className="splash-arabic mt-2 font-kufi text-[19px] font-bold text-[#F1DDE3]">لمسة</div>

      <div className="splash-line mt-5 h-[1.5px] w-[132px] bg-gradient-to-r from-transparent via-[#D8B36A] to-transparent" />

      <p dir="ltr" className="splash-tag mt-5 text-[13px] font-semibold tracking-[0.14em] text-[#CBB6BD] uppercase">Salons &amp; spas near you</p>

      <div className="splash-foot absolute inset-x-0 bottom-[54px] flex flex-col items-center gap-1.5">
        <span dir="ltr" className="text-[13px] font-semibold text-[#A99099]">Made with love ❤️</span>
        <span className="font-kufi text-[13px] font-semibold text-[#A99099]"><T ar="صُنع بالحب ❤️" /></span>
        <span className="mt-1 text-[13px] font-semibold tracking-[0.12em] text-[#7C6670]">Version {version}</span>
      </div>
    </div>
  );
}
