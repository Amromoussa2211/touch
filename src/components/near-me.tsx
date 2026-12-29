"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { T } from "./t";
import { IconPin } from "./icons";

/**
 * The near-me control.
 *
 * The position is asked for inside the tap itself: iOS refuses a geolocation call that
 * does not come from a gesture, which is why the button used to do nothing. Once the
 * browser hands back a fix the listing reloads around it and sorts by the real distance.
 *
 * Every way the browser can refuse is a line under the button instead of a silent tap:
 * a browser with no geolocation, a page served over http, a denied prompt, and no fix.
 */
const MSG = {
  denied: "لازم تسمحي للمتصفح بالوصول لموقعك، وبعدين دوسي تاني",
  failed: "معرفناش نجيب موقعك دلوقتي — جربي تاني",
  unsupported: "المتصفح ده مش بيدعم تحديد الموقع — اختاري منطقتك من الفلتر",
  insecure: "تحديد الموقع محتاج اتصال آمن (https)",
} as const;

type Fail = keyof typeof MSG;

export function NearMe({ base, active }: { base?: Record<string, string>; active?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<"" | Fail>("");

  function apply(lat: number, lng: number) {
    const qs = new URLSearchParams({
      ...(base ?? {}),
      lat: lat.toFixed(5),
      lng: lng.toFixed(5),
      sort: "distance",
    });
    router.push(`/search?${qs.toString()}`);
  }

  function ask() {
    setErr("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErr("unsupported");
      return;
    }
    if (!window.isSecureContext) {
      setErr("insecure");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setBusy(false);
        apply(p.coords.latitude, p.coords.longitude);
      },
      (e) => {
        setBusy(false);
        setErr(e && e.code === 1 ? "denied" : "failed");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  return (
    <div className="w-fit">
      <button
        type="button"
        onClick={ask}
        disabled={busy}
        className={`flex h-[34px] items-center gap-1.5 rounded-full px-3 text-[13px] font-bold disabled:opacity-70 ${
          active ? "bg-sel text-selfg" : "bg-rosedeep text-rosefg"
        }`}
      >
        <IconPin size={12} />
        {busy ? <T ar="بندوّر على موقعك…" /> : active ? <T ar="الأقرب ليك" /> : <T ar="ابحث بالقرب مني" />}
      </button>
      {err ? (
        <div className="mt-1.5 max-w-[260px]">
          {/* an alert region, so a screen reader says this instead of leaving the tap silent */}
          <p role="alert" className="rounded-xl bg-card px-2.5 py-1.5 text-[12px] font-semibold leading-snug text-ink shadow-soft">
            <T ar={MSG[err]} />
          </p>
          {/* the position was one way to narrow the list; the area filter is the other, and it
              is one tap away instead of a dead end */}
          <Link
            href={`/search${Object.keys(base ?? {}).length ? `?${new URLSearchParams(base).toString()}` : ""}`}
            className="mt-1 flex h-8 items-center justify-center gap-1 rounded-lg bg-blush px-2 text-[12px] font-extrabold text-rosedeep"
          >
            <T ar="اختاري منطقتك من البحث" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}
