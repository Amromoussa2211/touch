"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/components/t";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import type { WheelOption } from "@/lib/wheel";

const SIZE = 320;
const CX = SIZE / 2;
const CY = SIZE / 2;
const R = 152;

const SPARKS = [
  { left: "14%", top: "12%", delay: 0, color: "#BE5F72", size: 7 },
  { left: "84%", top: "9%", delay: 90, color: "#B99A6B", size: 6 },
  { left: "74%", top: "30%", delay: 160, color: "#6E7A55", size: 5 },
  { left: "22%", top: "32%", delay: 60, color: "#9E4457", size: 6 },
  { left: "48%", top: "4%", delay: 210, color: "#BE5F72", size: 4 },
  { left: "93%", top: "22%", delay: 130, color: "#B99A6B", size: 5 },
  { left: "5%", top: "24%", delay: 40, color: "#7C4B69", size: 5 },
  { left: "62%", top: "20%", delay: 180, color: "#BE5F72", size: 4 },
];

function slicePath(i: number, n: number) {
  const step = (Math.PI * 2) / n;
  const a0 = i * step - Math.PI / 2;
  const a1 = a0 + step;
  const x0 = CX + R * Math.cos(a0);
  const y0 = CY + R * Math.sin(a0);
  const x1 = CX + R * Math.cos(a1);
  const y1 = CY + R * Math.sin(a1);
  const large = step > Math.PI ? 1 : 0;
  return `M ${CX} ${CY} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${R} ${R} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`;
}

export function SpinWheel({ segments }: { segments: WheelOption[] }) {
  const locale = useLocale();
  const [rotation, setRotation] = useState(-180 / Math.max(segments.length, 1));
  const [duration, setDuration] = useState(4600);
  const [phase, setPhase] = useState<"idle" | "spinning" | "done">("idle");
  const [picked, setPicked] = useState<number | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const n = segments.length;
  const step = 360 / n;

  const spin = useCallback(() => {
    if (phase === "spinning" || n < 2) return;
    const i = Math.floor(Math.random() * n);
    const jitter = (Math.random() - 0.5) * (step - 16);
    const desired = ((-(i * step + step / 2) + jitter) % 360 + 360) % 360;
    setPhase("spinning");
    setPicked(null);
    setRotation((prev) => {
      const floor = prev + 360 * 4;
      return floor + ((desired - (floor % 360)) + 360) % 360;
    });
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const ms = reduced ? 450 : 4600;
    setDuration(ms);
    timer.current = window.setTimeout(() => {
      setPicked(i);
      setPhase("done");
    }, ms + 140);
  }, [n, phase, step]);

  const labels = useMemo(
    () =>
      segments.flatMap((s, i) => {
        const mid = (i + 0.5) * step;
        const rad = ((mid - 90) * Math.PI) / 180;
        const lx = CX + R * 0.62 * Math.cos(rad);
        const ly = CY + R * 0.62 * Math.sin(rad);
        const lines = locale === "en" ? s.enLines : s.arLines;
        // One <text> per line, never a <tspan>, and no letter-spacing: WebKit lays
        // SVG text out glyph by glyph when letter-spacing is non-zero (and mangles
        // nested tspans too), which drops bidi reordering and Arabic shaping
        // (webkit.org/b/275313), so "مكياج" came out as reversed, unjoined letters.
        return lines.map((line, idx) => (
          <text
            key={`${s.key}-${idx}`}
            x={lx}
            y={ly + (idx - (lines.length - 1) / 2) * 14}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="#FFFFFF"
            fontSize={lines.length > 1 ? 12 : 13}
            fontWeight={700}
            style={{
              fontFamily: "var(--font-kufi)",
              transform: `rotate(${-rotation}deg)`,
              transformBox: "view-box",
              transformOrigin: `${lx.toFixed(2)}px ${ly.toFixed(2)}px`,
              transition: `transform ${duration}ms cubic-bezier(.14,.72,.06,1)`,
            }}
          >
            {line}
          </text>
        ));
      }),
    [segments, step, locale, rotation, duration],
  );

  const dots = useMemo(
    () =>
      Array.from({ length: 24 }, (_, i) => {
        const a = ((i * 360) / 24 - 90) * (Math.PI / 180);
        return { cx: CX + (R + 9) * Math.cos(a), cy: CY + (R + 9) * Math.sin(a) };
      }),
    [],
  );

  const won = picked !== null ? segments[picked] : null;

  return (
    <div className="px-[22px]">
      <div className="relative mx-auto aspect-square w-full max-w-[348px]">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-full w-full drop-shadow-[0_18px_30px_rgba(58,34,41,.16)]" role="img" aria-label={locale === "en" ? "Touch wheel" : "عجلة لمسة"}>
          <circle cx={CX} cy={CY} r={R + 12} fill="var(--color-card)" />
          <circle cx={CX} cy={CY} r={R + 9} fill="none" stroke="var(--color-gold)" strokeOpacity={0.45} strokeWidth={1.4} />
          {dots.map((d, i) => (
            <circle key={i} cx={d.cx} cy={d.cy} r={i % 2 ? 1.6 : 2.4} fill="var(--color-gold)" opacity={i % 2 ? 0.45 : 0.8} />
          ))}

          <g
            style={{
              transform: `rotate(${rotation}deg)`,
              transformOrigin: `${CX}px ${CY}px`,
              transition: `transform ${duration}ms cubic-bezier(.14,.72,.06,1)`,
            }}
          >
            {segments.map((s, i) => (
              <path key={s.key} d={slicePath(i, n)} fill={s.color} stroke="#FFFFFF" strokeOpacity={0.9} strokeWidth={2.5} />
            ))}
            {labels}
          </g>

          <circle cx={CX} cy={CY} r={47} fill="var(--color-card)" stroke="var(--color-gold)" strokeOpacity={0.5} strokeWidth={2} />
          <circle cx={CX} cy={CY} r={40} fill="none" stroke="var(--color-line)" strokeWidth={1} />
          <text x={CX} y={CY - 4} textAnchor="middle" fill="var(--color-rosedeep)" fontSize={17} fontWeight={700} style={{ fontFamily: "var(--font-kufi)" }}>
            لمسة
          </text>
          <text x={CX} y={CY + 14} textAnchor="middle" fill="var(--color-gold)" fontSize={7.5} letterSpacing={2.4} fontWeight={700}>
            TOUCH
          </text>

          <path
            d={`M ${CX - 13} ${CY - R - 14} L ${CX + 13} ${CY - R - 14} L ${CX} ${CY - R + 9} Z`}
            fill="var(--color-ink)"
            stroke="#FFFFFF"
            strokeWidth={3}
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <button
        id="spin-btn"
        type="button"
        onClick={spin}
        disabled={phase === "spinning"}
        className="grad-rose mt-5 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl font-kufi text-[14.5px] font-bold text-white shadow-[0_12px_24px_-12px_rgba(109,63,214,.85)] disabled:opacity-60"
      >
        <Sparkle />
        {phase === "spinning" ? <T ar="بتلف…" /> : <T ar="لفّي العجلة" />}
      </button>

      <p className="mt-3 text-center text-[13px] font-semibold leading-6 text-muted">
        <T ar="العجلة بتختار من الخدمات المتاحة عندنا دلوقتي" />
        <br />
        <T ar="مفيش خصومات ولا أكواد ولا جايزة، اختيار بس" />
      </p>

      {won ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-gradient-to-t from-[rgba(24,12,18,.72)] via-[rgba(24,12,18,.34)] to-[rgba(24,12,18,.10)] px-4 pb-[92px]">
          <div className="wheel-pop relative w-full max-w-[360px] overflow-hidden rounded-[28px] bg-card p-5 text-center shadow-card">
            {SPARKS.map((s, i) => (
              <span
                key={i}
                className="wheel-spark pointer-events-none absolute rounded-full"
                style={{ left: s.left, top: s.top, width: s.size, height: s.size, background: s.color, animationDelay: `${s.delay}ms` }}
              />
            ))}
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full" style={{ background: won.color }}>
              <Sparkle size={24} white />
            </div>
            <div className="mt-3 text-[13px] font-extrabold tracking-wide text-rosedeep">
              <T ar="طلعلك" />
            </div>
            <div id="wheel-result" className="mt-1 font-kufi text-[26px] font-bold leading-tight text-ink">{locale === "en" ? won.en : won.ar}</div>
            <div className="mt-2 text-[13px] font-semibold text-soft">
              <b className="num font-extrabold text-ink">{won.salons}</b> <T ar="صالون وسبا بيقدموها" /> · <T ar="من" /> <Price p={won.from} className="font-bold text-ink" />
            </div>

            <Link
              id="continue-btn"
              href={`/search?seg=${won.key}`}
              className="grad-rose mt-4 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl font-kufi text-[14.5px] font-bold text-white shadow-[0_12px_24px_-12px_rgba(109,63,214,.85)]"
            >
              <T ar="شوفي الخدمات والصالونات" />
            </Link>
            <button
              id="spin-again-btn"
              type="button"
              onClick={() => {
                setPicked(null);
                setPhase("idle");
                spin();
              }}
              className="mt-2 h-10 w-full text-[13px] font-bold text-soft"
            >
              <T ar="لفّي تاني" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Sparkle({ size = 16, white }: { size?: number; white?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={white ? "#FFFFFF" : "currentColor"} aria-hidden>
      <path d="M12 2.4l2.3 6.2 6.3 2.3-6.3 2.3L12 19.4l-2.3-6.2L3.4 10.9l6.3-2.3L12 2.4Z" />
      <path d="M19.4 15.2l.9 2.4 2.4.9-2.4.9-.9 2.4-.9-2.4-2.4-.9 2.4-.9.9-2.4Z" opacity={0.7} />
    </svg>
  );
}
