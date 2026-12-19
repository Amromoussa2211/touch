"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker as LeafletMarker } from "leaflet";
import { T, useLocale } from "@/components/t";
import { translate } from "@/lib/i18n";

type Hit = { label: string; lat: number; lng: number };

const NOMINATIM = "https://nominatim.openstreetmap.org";
/** one static OSM tile of Cairo: paints at once, keeps the first screen light */
const POSTER = "https://tile.openstreetmap.org/13/4806/3379.png";

/** keep the browser's pin readable: one brand dot, fixed size */
const pinIcon = (L: typeof import("leaflet")) =>
  L.divIcon({
    className: "touch-pin",
    html: `<span class="touch-pin-dot touch-pin-pick"><i></i></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });

export function LocationPicker({
  name = "address",
  label,
  hint,
  initialAddress,
  initialLat,
  initialLng,
  center = [30.0444, 31.2357],
  zoom = 13,
  required = true,
  onPick,
}: {
  name?: string;
  label: string;
  hint?: string;
  initialAddress?: string | null;
  initialLat?: number | null;
  initialLng?: number | null;
  center?: [number, number];
  zoom?: number;
  required?: boolean;
  /** the parent hears every pin move: a form that keeps a draft needs the coordinates */
  onPick?: (p: { address: string; lat: number; lng: number }) => void;
}) {
  const locale = useLocale();
  const t = (ar: string) => translate(locale, ar);
  const holder = useRef<HTMLDivElement | null>(null);
  const map = useRef<LeafletMap | null>(null);
  const marker = useRef<LeafletMarker | null>(null);
  const leaflet = useRef<typeof import("leaflet") | null>(null);
  const geoSeq = useRef(0);

  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState<[number, number] | null>(
    initialLat != null && initialLng != null ? [initialLat, initialLng] : null,
  );
  const [address, setAddress] = useState(initialAddress ?? "");
  // held in a ref so a fresh callback on every render cannot re-run the effect below
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  useEffect(() => {
    if (pos) onPickRef.current?.({ address, lat: pos[0], lng: pos[1] });
  }, [pos, address]);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [busy, setBusy] = useState<"" | "search" | "gps" | "addr">("");
  const [err, setErr] = useState("");

  // ---- map boot -----------------------------------------------------------
  // the interactive map waits a beat: a static tile paints first, so the page's
  // largest contentful paint is a ~15KB image instead of a 250KB JS chunk + tiles
  useEffect(() => {
    const t = window.setTimeout(() => setMounted(true), 1800);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let dead = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (dead || !holder.current) return;
      leaflet.current = L;
      const start: [number, number] = initialLat != null && initialLng != null ? [initialLat, initialLng] : center;
      const m = L.map(holder.current, {
        center: start,
        zoom: initialLat != null ? 16 : zoom,
        zoomControl: true,
        scrollWheelZoom: false,
        attributionControl: true,
      });
      map.current = m;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(m);

      const mk = L.marker(start, { icon: pinIcon(L), draggable: true, autoPan: true }).addTo(m);
      marker.current = mk;
      mk.on("dragend", () => {
        const p = mk.getLatLng();
        setPos([p.lat, p.lng]);
      });
      m.on("click", (e) => {
        mk.setLatLng(e.latlng);
        setPos([e.latlng.lat, e.latlng.lng]);
      });
      if (initialLat == null) {
        mk.setOpacity(0);
      }
    })();
    return () => {
      dead = true;
      map.current?.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  // ---- move the pin whenever the position changes -------------------------
  useEffect(() => {
    const L = leaflet.current;
    const m = map.current;
    const mk = marker.current;
    if (!L || !m || !mk || !pos) return;
    mk.setOpacity(1);
    mk.setLatLng(pos);
    m.panTo(pos);
  }, [pos]);

  // ---- reverse geocode (pin -> address) -----------------------------------
  const reverse = useCallback(async (lat: number, lng: number) => {
    const seq = ++geoSeq.current;
    setBusy("addr");
    try {
      const r = await fetch(
        `${NOMINATIM}/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=ar&zoom=18`,
        { headers: { Accept: "application/json" } },
      );
      if (!r.ok) throw new Error("reverse");
      const j = (await r.json()) as { display_name?: string };
      if (seq !== geoSeq.current) return;
      if (j.display_name) setAddress(j.display_name);
    } catch {
      if (seq === geoSeq.current) setErr("مقدرناش نجيب اسم المكان — اكتبي العنوان بنفسك وكمّلي");
    } finally {
      if (seq === geoSeq.current) setBusy("");
    }
  }, []);

  // pin moved by hand: refresh the address under it.
  // only the very first pass is skipped, and only when we started with a saved pin.
  const firstRun = useRef(initialLat != null && initialLng != null);
  useEffect(() => {
    if (!pos) return;
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const t = setTimeout(() => void reverse(pos[0], pos[1]), 350);
    return () => clearTimeout(t);
  }, [pos, reverse]);

  // ---- search by text ------------------------------------------------------
  async function search(e?: React.FormEvent) {
    e?.preventDefault();
    const q = query.trim();
    if (q.length < 3) {
      setErr("اكتبي ٣ حروف على الأقل للبحث");
      return;
    }
    setErr("");
    setBusy("search");
    setHits([]);
    try {
      const r = await fetch(
        `${NOMINATIM}/search?format=jsonv2&q=${encodeURIComponent(q)}&accept-language=ar&limit=5&addressdetails=1`,
        { headers: { Accept: "application/json" } },
      );
      if (!r.ok) throw new Error("search");
      const j = (await r.json()) as { display_name: string; lat: string; lon: string }[];
      if (!j.length) {
        setErr("مالقيناش المكان ده — جربي اسم تاني أو دوسي على الخريطة");
        return;
      }
      setHits(j.map((h) => ({ label: h.display_name, lat: Number(h.lat), lng: Number(h.lon) })));
    } catch {
      setErr("البحث مش شغال دلوقتي — دوسي على الخريطة أو استخدمي موقعك الحالي");
    } finally {
      setBusy("");
    }
  }

  function pick(h: Hit) {
    setHits([]);
    setQuery("");
    setErr("");
    setAddress(h.label);
    setPos([h.lat, h.lng]);
    map.current?.setView([h.lat, h.lng], 16);
  }

  // ---- my current location -------------------------------------------------
  function locate() {
    setErr("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErr("متصفحك مش بيدعم تحديد الموقع — دوسي على الخريطة");
      return;
    }
    setBusy("gps");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const next: [number, number] = [p.coords.latitude, p.coords.longitude];
        setPos(next);
        map.current?.setView(next, 17);
        setBusy("");
        void reverse(next[0], next[1]);
      },
      (e) => {
        setBusy("");
        setErr(
          e.code === e.PERMISSION_DENIED
            ? "لازم تسمحي للمتصفح بالوصول لموقعك، أو دوسي على الخريطة وحددي مكانك"
            : "معرفناش نجيب موقعك دلوقتي — جربي تاني أو دوسي على الخريطة",
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  }

  // ---- block submit when there is no usable location ----------------------
  useEffect(() => {
    const form = holder.current?.closest("form");
    if (!form || !required) return;
    const guard = (e: Event) => {
      const clean = address.trim();
      const problem = !pos
        ? "حددي مكانك على الخريطة الأول (دوسي على الخريطة أو استخدمي موقعك الحالي)"
        : clean.length < 10
          ? "العنوان ناقص — اكتبي الشارع ورقم العمارة والدور (١٠ حروف على الأقل)"
          : "";
      if (problem) {
        e.preventDefault();
        e.stopPropagation();
        setErr(problem);
        holder.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    };
    form.addEventListener("submit", guard, true);
    return () => form.removeEventListener("submit", guard, true);
  }, [pos, address, required]);

  const shown = busy === "addr" ? "بنجيب العنوان…" : busy === "gps" ? "بندوّر على موقعك…" : "";

  return (
    <div className="rounded-2xl bg-card p-3 shadow-soft">
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-bold">{t(label)}</h3>
        <span className="rounded-full bg-blush px-2 py-0.5 text-[13px] font-extrabold capitalize text-rosedeep"><T ar="على الخريطة" /></span>
      </div>
      {hint ? <p className="mt-1 text-[13px] font-semibold text-muted">{t(hint)}</p> : null}

      <div className="mt-2 flex items-center gap-1.5">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void search();
            }
          }}
          placeholder={t("ابحثي بالعنوان أو اسم المنطقة")}
          className="h-[38px] flex-1 rounded-xl border border-line bg-card px-3 text-[13px] font-semibold outline-none focus:border-rose"
        />
        <button
          type="button"
          onClick={() => void search()}
          disabled={busy === "search"}
          className="h-[38px] rounded-xl bg-sel px-3 text-[13px] font-bold text-selfg disabled:opacity-50"
        >
          {busy === "search" ? <T ar="بندوّر…" /> : <T ar="بحث" />}
        </button>
      </div>

      {hits.length ? (
        <div className="mt-1.5 overflow-hidden rounded-xl border border-line">
          {hits.map((h) => (
            <button
              key={`${h.lat},${h.lng}`}
              type="button"
              onClick={() => pick(h)}
              className="block w-full border-b border-line px-2.5 py-2 text-right text-[13px] font-semibold last:border-0 hover:bg-blush"
            >
              {h.label}
            </button>
          ))}
        </div>
      ) : null}

      <div className="relative mt-2 overflow-hidden rounded-xl border border-line">
        <div className="relative h-[210px] w-full">
          <div ref={holder} className="absolute inset-0 z-[400]" style={{ touchAction: "pan-x pan-y" }} />
          {!mounted ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={POSTER}
              alt=""
              aria-hidden
              fetchPriority="high"
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : null}
        </div>
        <button
          type="button"
          onClick={locate}
          disabled={busy === "gps"}
          className="absolute bottom-2 left-2 z-[500] flex h-[34px] items-center gap-1 rounded-full bg-card px-3 text-[13px] font-extrabold text-ink shadow-soft disabled:opacity-60"
        >
          <span aria-hidden>◎</span> {busy === "gps" ? <T ar="بندوّر…" /> : <T ar="موقعي الحالي" />}
        </button>
      </div>

      <div className="mt-2 text-[13px] font-bold text-muted">
        {pos ? (
          <>
            <span className="text-sage">✓ <T ar="اتحدد المكان" /></span>{" "}
            <span className="num" dir="ltr" style={{ unicodeBidi: "isolate" }}>
              ({pos[0].toFixed(5)}, {pos[1].toFixed(5)})
            </span>
          </>
        ) : (
          <T ar="لسه محددتيش مكان — دوسي على الخريطة أو استخدمي موقعك الحالي" />
        )}
      </div>

      <input
        name={name}
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        placeholder={t("العنوان بالتفصيل: الشارع، رقم العمارة، الدور")}
        className="mt-1.5 h-[42px] w-full rounded-xl border border-line bg-card px-3 text-[13px] font-semibold outline-none focus:border-rose"
      />
      <input type="hidden" name="lat" value={pos ? String(pos[0]) : ""} />
      <input type="hidden" name="lng" value={pos ? String(pos[1]) : ""} />

      {shown ? <div className="mt-1 text-[13px] font-bold text-muted"><T ar={shown} /></div> : null}
      {err ? (
        <div className="mt-1.5 rounded-lg bg-dangersoft px-2 py-1.5 text-[13px] font-bold text-danger"><T ar={err} /></div>
      ) : null}
    </div>
  );
}
