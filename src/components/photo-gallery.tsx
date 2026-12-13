"use client";

import { Photo } from "@/components/photo";
import { useCallback, useEffect, useState } from "react";
import { useLocale } from "./t";

/**
 * Every photo in the app opens full screen: tap a thumbnail, swipe or use the
 * arrows, and a clear close button. Works the same in light and dark.
 */
function Lightbox({ photos, index, onClose, onIndex }: { photos: string[]; index: number; onClose: () => void; onIndex: (i: number) => void }) {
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

  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col bg-[#0B0712]"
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
export function PhotoHero({ src, photos, badge, className = "" }: { src: string; photos: string[]; badge?: string; className?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const set = photos.length ? photos : [src];
  const start = Math.max(0, set.indexOf(src));
  return (
    <>
      <button type="button" onClick={() => setOpen(start)} className={`relative block w-full ${className}`} aria-label="تكبير الصورة">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <Photo src={src} alt="" fill sizes="(max-width: 430px) 100vw, 430px" priority className="object-cover" />
        {badge ? (
          <span className="absolute bottom-3 right-3 rounded-full bg-[rgba(20,10,30,.62)] px-2.5 py-1 text-[13px] font-bold text-white">
            {badge}
          </span>
        ) : null}
      </button>
      {open !== null ? <Lightbox photos={set} index={open} onIndex={setOpen} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
