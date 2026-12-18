"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { T } from "./t";
import { IconClose, IconPin } from "./icons";

export type DistrictItem = { name: string; count: number; href: string; on: boolean };

/**
 * The district filter. A panel that closes itself: on a pick (before the navigation, so a
 * client-side transition cannot leave it hanging over the results), on a tap outside it, and
 * on Escape. It always mounts closed, so arriving on a page with a district already chosen
 * shows the closed control with that district's name on it.
 */
export function DistrictPicker({ active, items }: { active: string; items: DistrictItem[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative mx-[22px] mt-1 mb-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-[34px] w-fit items-center gap-1.5 rounded-full border border-line bg-card px-3 text-[13px] font-bold text-ink2"
      >
        <IconPin size={12} className="text-rosedeep" />
        {active ? <b className="font-extrabold text-ink"><T ar={active} /></b> : <T ar="كل المناطق" />}
        <span className="text-[9px] opacity-60">{open ? "▴" : "▾"}</span>
      </button>
      {open ? (
        <>
          {/* a dim behind the panel: it used to float over the results with nothing
              marking the page behind it and no way out but a tap outside */}
          <div className="fixed inset-0 z-20 bg-black/40" aria-hidden onClick={() => setOpen(false)} />
          <div className="absolute z-30 mt-1.5 max-h-[260px] w-full overflow-y-auto rounded-2xl bg-card p-1 shadow-soft">
            <div className="flex items-center justify-between px-2.5 py-1.5">
              <span className="text-[12px] font-bold text-muted"><T ar="المنطقة" /></span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق"
                className="grid h-7 w-7 place-items-center rounded-full bg-blush2 text-soft"
              >
                <IconClose size={11} />
              </button>
            </div>
            {items.map((d) => (
            <Link
              key={d.name || "all"}
              href={d.href}
              onClick={() => setOpen(false)}
              className={`flex items-center justify-between rounded-xl px-2.5 py-2 text-[13px] font-bold ${d.on ? "bg-blush text-ink" : "text-soft"}`}
            >
              <span>{d.name ? <T ar={d.name} /> : <T ar="كل المناطق" />}</span>
              <span className="num text-[13px] font-bold text-muted">{d.count}</span>
            </Link>
            ))}
          </div>
        </>
      ) : null}
    </div>
  );
}
