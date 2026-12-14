"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { IconSearch, IconClose } from "./icons";
import { useLocale } from "./t";
import { translate } from "@/lib/i18n";

export function SearchField({ initial = "" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  const router = useRouter();
  const params = useSearchParams();
  const locale = useLocale();

  function go(v: string) {
    const p = new URLSearchParams(params.toString());
    if (v) p.set("q", v);
    else p.delete("q");
    router.push(`/search?${p.toString()}`);
  }

  // typing filters on its own, a beat after she stops, so a phone user is not left waiting
  // for a key she cannot see. The pushed query string is the same one Enter builds.
  useEffect(() => {
    const typed = value.trim();
    if (typed === (params.get("q") ?? "").trim()) return;
    const t = setTimeout(() => {
      const p = new URLSearchParams(params.toString());
      if (typed) p.set("q", typed);
      else p.delete("q");
      router.replace(`/search?${p.toString()}`);
    }, 300);
    return () => clearTimeout(t);
  }, [value, params, router]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        go(value);
      }}
      className="flex h-[44px] flex-1 items-center gap-2 rounded-[15px] border-[1.4px] border-[rgba(139,92,246,.45)] bg-card px-3 shadow-soft"
    >
      <button type="submit" aria-label={translate(locale, "بحث")} className="flex shrink-0 items-center justify-center">
        <IconSearch size={15} className="text-rose" />
      </button>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={translate(locale, "ابحثي عن صالون أو خدمة")}
        className="min-w-0 flex-1 bg-transparent text-[13px] font-bold outline-none placeholder:font-medium placeholder:text-muted"
      />
      {value ? (
        <button type="button" onClick={() => { setValue(""); go(""); }} className="flex tap44 h-[19px] w-[19px] shrink-0 items-center justify-center rounded-full bg-blush2 text-[#8C6F76]">
          <IconClose size={10} />
        </button>
      ) : null}
    </form>
  );
}
