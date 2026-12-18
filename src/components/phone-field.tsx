"use client";

import { useState } from "react";
import { T, useLocale } from "./t";
import { resolveCountry } from "@/lib/phone";
import { FlagMark } from "./flag-mark";

export type PhoneCountry = {
  code: string;
  label: string;
  labelEn: string;
  dial: string;
  hint: string;
  placeholder: string;
};

/**
 * The phone field: a country button with the flag and dial code that opens a short list,
 * then the number itself. The chosen country goes with the form as `country`.
 */
export function PhoneField({ options, initial }: { options: PhoneCountry[]; initial: string }) {
  const locale = useLocale();
  const [code, setCode] = useState(options.some((o) => o.code === initial) ? initial : options[0].code);
  const [open, setOpen] = useState(false);
  const active = options.find((o) => o.code === code) ?? options[0];

  return (
    <>
      <label className="text-[13px] font-bold text-soft" htmlFor="phone">
        <T ar="رقم الموبايل" />
      </label>
      <input type="hidden" name="country" value={code} />
      <div dir="ltr" className="relative mt-2 flex h-[54px] items-center gap-2 rounded-2xl bg-card px-3 shadow-soft">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-label="country"
          aria-expanded={open}
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-xl bg-blush px-2 text-[13px] font-bold text-ink2"
        >
          <FlagMark code={code} />
          <span className="num">+{active.dial}</span>
          <span className="text-[9px] leading-none opacity-70">▾</span>
        </button>
        <input
          id="phone"
          name="phone"
          inputMode="numeric"
          autoComplete="tel"
          placeholder={active.placeholder}
          onChange={(e) => {
            // the picker follows the number: type a number from another market and the
            // flag and rules move with it, instead of the number being refused
            const next = resolveCountry(e.target.value, code);
            if (next && next !== code) setCode(next);
          }}
          dir="ltr" className="num h-full min-w-0 flex-1 bg-transparent text-left text-[16px] font-bold tracking-wide outline-none placeholder:text-left placeholder:font-semibold placeholder:text-[#C0A9AF]"
        />
        {open ? (
          <>
            <button type="button" aria-label="close" onClick={() => setOpen(false)} className="fixed inset-0 z-40 cursor-default bg-black/10" />
            <div dir="ltr" className="absolute top-[58px] left-0 z-50 w-[232px] overflow-hidden rounded-2xl bg-card p-1 shadow-soft">
              {options.map((o) => (
                <button
                  key={o.code}
                  type="button"
                  onClick={() => {
                    setCode(o.code);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[13px] font-bold ${o.code === code ? "bg-blush text-ink" : "text-soft"}`}
                >
                  <FlagMark code={o.code} size={22} />
                  <span className="flex-1">{locale === "en" ? o.labelEn : o.label}</span>
                  <span className="num text-[13px] font-bold text-muted">+{o.dial}</span>
                </button>
              ))}
            </div>
          </>
        ) : null}
      </div>
      <div className="mt-2 text-left text-[13px] font-semibold text-muted">
        <T ar={active.hint} />
      </div>
    </>
  );
}
