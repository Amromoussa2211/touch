"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useLocale } from "./t";
import { translate } from "@/lib/i18n";

/**
 * The terms changed: a line at the top of the app that says so and offers the screen.
 *
 * It is a prompt, not a wall. Nothing behind it is blocked, signing out works, and it can
 * be put away for this visit — a banner that cannot be dismissed is a wall with better
 * manners. It never draws on the consent screen or on the texts themselves, where it would
 * be telling somebody to look at what they are already reading.
 *
 * It is a line in the page, not a layer over it. Every screen's header pins itself to the
 * top of the viewport, so a second sticky bar at that same edge has nowhere to go: it used
 * to sit at top-0 under a header that also sits at top-0, and the header (z-500 against the
 * banner's z-40) painted over it as soon as the page scrolled at all. The notice vanished
 * and its ✕ showed through the header's tint. Two sticky elements cannot share one edge, so
 * the one that is chrome keeps it and the one that is a notice stays in the flow above it.
 */
export function ConsentBanner({ version }: { version: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const key = `touch_consent_put_away:${version}`;
  const [putAway, setPutAway] = useState(true);

  // read after mount: the server has no sessionStorage, and a mismatch here would blank
  // the banner on every reload of the same visit
  useEffect(() => {
    try {
      setPutAway(sessionStorage.getItem(key) === "1");
    } catch {
      setPutAway(false);
    }
  }, [key]);

  const quiet = ["/consent", "/terms", "/privacy", "/login", "/welcome"].some(
    (p) => pathname === p || pathname?.startsWith(`${p}/`),
  );
  if (quiet || putAway) return null;

  const put = () => {
    try {
      sessionStorage.setItem(key, "1");
    } catch {
      /* a browser with storage off still gets the banner, which is the point */
    }
    setPutAway(true);
  };

  return (
    <div className="mx-auto flex w-full max-w-[430px] items-center gap-2 bg-ambersoft px-3 py-2 text-[12px] font-bold text-warn md:max-w-[1100px]">
      <span className="min-w-0 flex-1 leading-relaxed">
        {translate(locale, "الشروط اتحدثت — راجعي اللي اتغير وقولي رأيك.")}
      </span>
      <Link
        href={`/consent?next=${encodeURIComponent(pathname || "/")}`}
        className="shrink-0 rounded-lg bg-warn px-2 py-1 text-[11px] font-bold text-white"
      >
        {translate(locale, "شوفي الشروط")}
      </Link>
      <button
        type="button"
        onClick={put}
        aria-label={translate(locale, "شيلها للزيارة دي")}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/40 text-[13px] font-bold text-warn"
      >
        ✕
      </button>
    </div>
  );
}
