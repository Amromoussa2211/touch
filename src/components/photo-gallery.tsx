"use client";

import { Photo } from "@/components/photo";
import { smallVariant } from "@/lib/photo-urls";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocale } from "./t";
import { translate } from "@/lib/i18n";

/**
 * Every photo in the app opens full screen: tap a thumbnail, swipe or use the
 * arrows, and a clear close button. Works the same in light and dark.
 */
export function Lightbox({ photos, index, onClose, onIndex }: { photos: string[]; index: number; onClose: () => void; onIndex: (i: number) => void }) {
  const locale = useLocale();
  const [touchX, setTouchX] = useState<number | null>(null);
  const go = useCallback(
    (step: number) => onIndex((index + step + photos.length) % photos.length),
    [index, photos.length, onIndex],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") go(1);
      if (e.key === "ArrowRight") go(-1);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [go, onClose]);

  // A fixed layer inside the hero is still only as tall as the hero's stacking context, and
  // the salon page's booking bar (z-1100) is outside it: the bar painted over the viewer. The
  // viewer goes to the body instead, above every bar, the nav and the consent line.
  const viewer = (
    <div
      className="fixed inset-0 z-[3000] flex flex-col bg-[#0B0712]"
      role="dialog"
      aria-modal="true"
      aria-label={locale === "en" ? "Photo viewer" : "عارض الصور"}
      onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 45) go(dx > 0 ? -1 : 1);
        setTouchX(null);
      }}
    >
      <div className="flex items-center justify-between px-4 pt-[max(14px,env(safe-area-inset-top))]">
        <span dir="ltr" className="num rounded-full bg-white/12 px-3 py-1 text-[13px] font-bold text-white">
          {index + 1} / {photos.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={locale === "en" ? "Close" : "اقفلي"}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-[20px] font-bold text-white"
        >
          ✕
        </button>
      </div>

      <div className="relative flex flex-1 items-center justify-center px-2" onClick={onClose}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <span onClick={(e) => e.stopPropagation()} className="flex max-h-full max-w-full items-center justify-center">
          <Photo
            src={photos[index]}
            alt=""
            width={900}
            height={1200}
            sizes="100vw"
            className="max-h-full max-w-full rounded-2xl object-contain shadow-[0_20px_60px_rgba(0,0,0,.5)]"
          />
        </span>
        {photos.length > 1 ? (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                go(-1);
              }}
              aria-label={locale === "en" ? "Previous" : "اللي قبلها"}
              className="absolute top-1/2 right-3 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-[18px] font-bold text-white"
            >
              ›
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                go(1);
              }}
              aria-label={locale === "en" ? "Next" : "اللي بعدها"}
              className="absolute top-1/2 left-3 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-[18px] font-bold text-white"
            >
              ‹
            </button>
          </>
        ) : null}
      </div>

      <div className="flex items-center justify-center gap-1.5 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
        {photos.map((p, i) => (
          <span key={p + i} className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/35"}`} />
        ))}
      </div>
    </div>
  );

  return typeof document === "undefined" ? viewer : createPortal(viewer, document.body);
}

export function PhotoStrip({ photos, className = "" }: { photos: string[]; className?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!photos.length) return null;
  return (
    <>
      <div className={`flex gap-2 overflow-x-auto pb-1 ${className}`}>
        {photos.map((p, i) => (
          <button key={p + i} type="button" onClick={() => setOpen(i)} className="relative shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <Photo src={p} alt="" width={92} height={112} sizes="92px" className="h-[112px] w-[92px] rounded-2xl object-cover shadow-soft" />
            <span className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-black/5" />
          </button>
        ))}
      </div>
      {open !== null ? <Lightbox photos={photos} index={open} onIndex={setOpen} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

/** the hero image of a salon or a product: tapping it opens the whole set */
const ADVANCE_MS = 4200;

/**
 * The photos at the top of a venue or a stylist page.
 *
 * One photo behaves exactly as before: a single frame that opens the viewer. Two or more
 * turn the frame into a carousel that advances on its own every few seconds, swipes with a
 * finger, and shows where it is with dots. It stops advancing while she is touching it,
 * while the viewer is open, while the tab is hidden, and for anyone who asked the system
 * for reduced motion - an automatic movement a reader did not ask for is the thing that
 * setting exists to prevent.
 *
 * The count comes from the photos themselves, never from a stored gallery count.
 */
/** the header frame: the 720px copy when the upload carries one, the full photo otherwise */
function HeaderImage({ src, priority }: { src: string; priority: boolean }) {
  // a photo uploaded before the small copies existed has no "-sm" sibling: the browser asks
  // for it, gets a 404, and this flag is what brings the full photo in. It is a flag and not
  // a stored src, because setting the src back to the value it already held changes nothing
  // and React would skip the render that the fallback depends on.
  const [smallMissing, setSmallMissing] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  useEffect(() => setSmallMissing(false), [src]);
  // the 404 can land before the page hydrates, and an error the browser fired before React
  // was listening never reaches onError. So after mount the element is asked directly.
  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth === 0) setSmallMissing(true);
  }, [src, smallMissing]);
  const small = smallVariant(src);
  const hasSmall = small !== src && (src.startsWith("/uploads/") || /\/storage\/v1\/object\/public\//.test(src));
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={imgRef}
        src={hasSmall && !smallMissing ? small : src}
        alt=""
        loading={priority ? "eager" : "lazy"}
        onError={() => setSmallMissing(true)}
        className="absolute inset-0 h-full w-full object-cover"
      />
    </>
  );
}

export function PhotoHero({
  src,
  photos,
  badge,
  className = "",
  intervalMs = ADVANCE_MS,
}: {
  src: string;
  photos: string[];
  badge?: string;
  className?: string;
  intervalMs?: number;
}) {
  const set = (photos.length ? photos : [src]).filter(Boolean);
  const multi = set.length > 1;
  const locale = useLocale();
  const [open, setOpen] = useState<number | null>(null);
  const [index, setIndex] = useState(0);
  const [touching, setTouching] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  // the finger's own gesture decides tap versus swipe, never the track's scrolling: the
  // carousel scrolls itself every few seconds, and a scroll listener cannot tell that apart
  // from a finger, so a plain tap used to be swallowed as if it had swiped
  const swipedRef = useRef(false);
  const downRef = useRef<{ x: number; y: number } | null>(null);
  const resumeRef = useRef<number | null>(null);

  const width = () => trackRef.current?.clientWidth ?? 1;

  // follow a finger: whatever the browser scrolled to is the slide we are on
  useEffect(() => {
    const el = trackRef.current;
    if (!el || !multi) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
        setIndex((prev) => (prev === i ? prev : i));
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, [multi]);

  // the automatic advance
  useEffect(() => {
    if (!multi || touching || open !== null) return;
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      const el = trackRef.current;
      if (!el || document.hidden) return;
      const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
      el.scrollTo({ left: ((i + 1) % set.length) * el.clientWidth, behavior: "smooth" });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [multi, touching, open, intervalMs, set.length]);

  useEffect(() => () => {
    if (resumeRef.current) window.clearTimeout(resumeRef.current);
  }, []);

  function hold(event: React.PointerEvent) {
    if (resumeRef.current) window.clearTimeout(resumeRef.current);
    setTouching(true);
    swipedRef.current = false;
    downRef.current = { x: event.clientX, y: event.clientY };
  }

  /** a finger that moved further than this went looking for the next photo, it did not tap */
  const TAP_SLOP = 8;

  function release(event: React.PointerEvent) {
    const down = downRef.current;
    downRef.current = null;
    swipedRef.current = down ? Math.hypot(event.clientX - down.x, event.clientY - down.y) > TAP_SLOP : false;
    // a short grace after the finger lifts, so the page does not jump under her hand
    if (resumeRef.current) window.clearTimeout(resumeRef.current);
    resumeRef.current = window.setTimeout(() => setTouching(false), 5000);
  }

  function goTo(i: number) {
    const el = trackRef.current;
    if (!el) return;
    const clamped = ((i % set.length) + set.length) % set.length;
    el.scrollTo({ left: clamped * width(), behavior: "smooth" });
    setIndex(clamped);
  }

  return (
    <>
      <div className={`relative overflow-hidden ${className}`}>
        <div
          ref={trackRef}
          data-photo-track
          dir="ltr"
          className={`flex h-full snap-x snap-mandatory ${multi ? "overflow-x-auto" : "overflow-hidden"} [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden`}
          onPointerDown={hold}
          onPointerUp={release}
          onPointerCancel={release}
        >
          {set.map((p, i) => (
            <button
              key={p + i}
              type="button"
              onClick={() => {
                if (swipedRef.current) return;
                setOpen(i);
              }}
              className="relative h-full w-full shrink-0 snap-center"
              aria-label={translate(locale, "تكبير الصورة")}
            >
              {/* the header plays the small copy; anything without one falls back to the full photo */}
              <HeaderImage src={p} priority={i === 0} />
            </button>
          ))}
        </div>
        {badge ? (
          <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-[rgba(20,10,30,.62)] px-2.5 py-1 text-[13px] font-bold text-white">
            {badge}
          </span>
        ) : null}
        {multi ? (
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5">
            {set.map((p, i) => (
              <button
                key={`dot-${p}-${i}`}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`صورة ${i + 1}`}
                aria-current={i === index}
                className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/50"}`}
              />
            ))}
          </div>
        ) : null}
      </div>
      {open !== null ? <Lightbox photos={set} index={open} onIndex={setOpen} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
