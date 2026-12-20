"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "@/components/t";
import { dirOf } from "@/lib/i18n";

const SEEN_KEY = "touch_splash_seen";
// the last line of the splash lands at 1.2s (see the splash-* rules in globals.css), so the
// hold has to outlast it: it used to be 800ms, which faded the screen out before the tagline
// and the footer had animated in, so the splash read as a logo on a burgundy ground
const HOLD_MS = 1300;
const FADE_MS = 420;

/**
 * Brand splash: burgundy ground, the rose logo with its white T, the name in both scripts,
 * the tagline, and the "made with love" footer with the version.
 *
 * It is rendered on the server as well as in the browser, so it is already in the first paint
 * and the Android app's own launch screen hands over to it with no flash of the home screen
 * underneath. A session that has already seen it carries `splash-seen` on <html>, set by the
 * inline script in the layout before the first paint, which keeps it out of the way.
 *
 * It can never become a wall. It is dismissed by a tap, and if this component never runs at
 * all — a blocked bundle, a chunk that failed to load, an old cached page — the CSS on
 * .splash-root fades it out on its own timer and the inline script in the layout takes it out
 * of the document. The splash must not be able to hold the app hostage.
 */
export function Splash() {
  const [phase, setPhase] = useState<"in" | "out" | "hidden">("in");
  const timers = useRef<{ out?: number; done?: number }>({});
  const locale = useLocale();
  const version = process.env.NEXT_PUBLIC_APP_VERSION ?? "1.0.0";

  function finish() {
    setPhase("hidden");
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* private mode: show it again next time, nothing breaks */
    }
  }

  function dismiss() {
    if (phase !== "in") return;
    window.clearTimeout(timers.current.out);
    window.clearTimeout(timers.current.done);
    setPhase("out");
    timers.current.done = window.setTimeout(finish, FADE_MS);
  }

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN_KEY) === "1";
    } catch {
      seen = false;
    }
    if (seen) {
      setPhase("hidden");
      return;
    }

    timers.current.out = window.setTimeout(() => setPhase("out"), HOLD_MS);
    timers.current.done = window.setTimeout(finish, HOLD_MS + FADE_MS);

    return () => {
      window.clearTimeout(timers.current.out);
      window.clearTimeout(timers.current.done);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (phase === "hidden") return null;

  return (
    <div
      aria-hidden
      dir={dirOf(locale)}
      onPointerDown={dismiss}
      className={`splash-root fixed inset-0 z-[200] flex flex-col items-center justify-center bg-[#200F17] transition-opacity duration-[420ms] ${
        phase === "out" ? "splash-away pointer-events-none opacity-0" : "opacity-100"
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

      {/* the phone's gesture bar eats the last few pixels: the footer sits above it.
          One line, in the language the app is in: both languages stacked read as a repeat. */}
      <div className="splash-foot absolute inset-x-0 bottom-[calc(54px+env(safe-area-inset-bottom))] flex flex-col items-center gap-1.5">
        {locale === "en" ? (
          <span dir="ltr" className="text-[13px] font-semibold text-[#A99099]">Made with love ❤️</span>
        ) : (
          <span dir="rtl" className="font-kufi text-[13px] font-semibold text-[#A99099]">صُنع بالحب ❤️</span>
        )}
        <span dir="ltr" className="mt-1 text-[13px] font-semibold tracking-[0.12em] text-[#7C6670]">Version {version}</span>
      </div>
    </div>
  );
}
