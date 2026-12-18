"use client";

import { useEffect, useRef, useState } from "react";
import { T } from "@/components/t";
import { EN } from "@/lib/dictionary";
import { IconClose, IconPin } from "@/components/icons";

/**
 * Every area choice in the app as one closed control: the chosen area on a button, and the list
 * behind it. The same shape as the search filter's area panel (a dim, a panel, Escape and a
 * tap outside all close it), because a wall of chips pushed the rest of the form off screen.
 *
 * The list is the market's own short list, not every district a salon happens to sit in, so
 * the same place cannot show up twice in two spellings.
 */
export function AreaPicker({
  areas,
  initial,
  name = "district",
  label = "المنطقة",
  onChange,
}: {
  areas: string[];
  initial: string;
  name?: string;
  label?: string;
  onChange?: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(initial || areas[0] || "");
  const [q, setQ] = useState("");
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

  // the list is written in Arabic, but half the stored areas are Latin: a search for "mar"
  // has to reach "دبي مارينا" the way a customer would type it, so the English name counts too
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? areas.filter((a) => a.includes(q.trim()) || (EN[a] ?? "").toLowerCase().includes(needle) || a.toLowerCase().includes(needle))
    : areas;

  return (
    <div ref={box} className="relative mt-2">
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        aria-expanded={open}
        aria-label="منطقتك"
        onClick={() => setOpen((o) => !o)}
        className="flex h-[52px] w-full items-center justify-between gap-2 rounded-2xl bg-card px-4 text-[14px] font-bold shadow-soft"
      >
        <span className="flex items-center gap-2 text-ink">
          <IconPin size={13} className="text-rosedeep" />
          <T ar={value || "اختاري منطقتك"} />
        </span>
        <span className="text-[10px] text-muted">{open ? "▴" : "▾"}</span>
      </button>
      {open ? (
        <>
          <div className="fixed inset-0 z-20 bg-black/40" aria-hidden onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 z-30 mt-1.5 max-h-[260px] overflow-y-auto rounded-2xl bg-card p-1 shadow-soft">
            <div className="flex items-center justify-between px-2.5 py-1.5">
              <span className="text-[12px] font-bold text-muted"><T ar={label} /></span>
              <button type="button" onClick={() => setOpen(false)} className="grid h-7 w-7 place-items-center rounded-full bg-blush text-ink2" aria-label="إغلاق">
                <IconClose size={11} />
              </button>
            </div>
            <div className="px-1.5 pb-1.5">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="دوّري على منطقة"
                className="h-9 w-full rounded-xl border border-line bg-sheets px-2.5 text-[13px] font-semibold outline-none"
              />
            </div>
            {shown.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => {
                  setValue(a);
                  onChange?.(a);
                  setOpen(false);
                  setQ("");
                }}
                className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-[13px] font-bold ${
                  a === value ? "bg-sel text-selfg" : "text-ink2"
                }`}
              >
                <T ar={a} />
                {a === value ? <span className="text-[11px]">✓</span> : null}
              </button>
            ))}
            {!shown.length ? <div className="px-2.5 py-3 text-center text-[12px] font-semibold text-muted"><T ar="مفيش منطقة بالاسم ده" /></div> : null}
          </div>
        </>
      ) : null}
    </div>
  );
}
