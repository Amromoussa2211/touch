"use client";

import { useRef, useState } from "react";
import { T } from "./t";

/**
 * One photo, straight from the phone.
 *
 * A real <input type="file"> is the only thing that opens the iOS/Android picker, and with
 * an image accept list and no `capture` attribute the sheet offers both the photo library
 * and the camera. `capture` would send her straight to the camera and hide the library, so
 * it is deliberately not set.
 *
 * Every photo is re-encoded here before it is sent: long edge 1600px, JPEG at 0.85. That is
 * what reaches storage, whatever the phone handed over — a 12 MB camera JPEG, a HEIC from
 * the iOS library, a screenshot. It also means the server's 5 MB cap is never the thing that
 * fails on a normal phone photo. A file the browser cannot decode at all is refused here
 * with a message, so nothing large or unreadable is uploaded and nothing fails silently.
 */
const MAX_EDGE = 1600;
/** the header plays this one: same photo at 720px, ~60-90 kB instead of a few hundred */
const THUMB_EDGE = 720;
const THUMB_QUALITY = 0.8;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const QUALITY = 0.85;

/** decode through an <img> when createImageBitmap will not take the file (some HEIC) */
async function decode(file: File): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void } | null> {
  try {
    const bitmap = await createImageBitmap(file);
    return { width: bitmap.width, height: bitmap.height, draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h) };
  } catch {
    // fall through to the <img> path
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { width: img.naturalWidth, height: img.naturalHeight, draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h) };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function shrinkTo(file: File, edge: number, quality: number): Promise<File | null> {
  const source = await decode(file);
  if (!source || !source.width || !source.height) return null;
  const scale = Math.min(1, edge / Math.max(source.width, source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  source.draw(ctx, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) return null;
  return new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "photo"}-sm.jpg`, { type: "image/jpeg" });
}

async function shrink(file: File): Promise<File | null> {
  const source = await decode(file);
  if (!source || !source.width || !source.height) return null;
  const scale = Math.min(1, MAX_EDGE / Math.max(source.width, source.height));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  source.draw(ctx, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
  if (!blob) return null;
  return new File([blob], `${file.name.replace(/\.[^.]+$/, "") || "photo"}.jpg`, { type: "image/jpeg" });
}

export function PhotoInput({
  value,
  onChange,
  label,
  hint,
}: {
  value: string;
  onChange: (url: string) => void;
  label?: React.ReactNode;
  hint?: React.ReactNode;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const ready = await shrink(file);
      if (!ready) {
        setError("الصورة دي مش مقروءة — جرّبي صورة تانية من المعرض.");
        return;
      }
      if (ready.size > MAX_UPLOAD_BYTES) {
        setError("الصورة كبيرة أوي — جرّبي صورة تانية أو صوّريها تاني.");
        return;
      }
      const body = new FormData();
      body.append("files", ready);
      const small = await shrinkTo(file, THUMB_EDGE, THUMB_QUALITY);
      if (small) body.append("thumbs", small);
      const res = await fetch("/api/uploads", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { urls?: string[]; error?: string };
      if (!res.ok) {
        setError(
          data.error === "size"
            ? "الصورة أكبر من ٥ ميجا"
            : data.error === "type"
              ? "الملف لازم يكون صورة (JPG أو PNG أو HEIC)"
              : "الرفع فشل، جرّبي تاني.",
        );
        return;
      }
      onChange(data.urls?.[0] ?? "");
    } catch {
      setError("الرفع فشل، جرّبي تاني.");
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  }

  return (
    <div>
      {label ? <span className="text-[13px] font-bold text-ink">{label}</span> : null}
      <div className="mt-1 flex items-center gap-2">
        {value ? (
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-blush">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={value} alt="" className="h-full w-full object-cover" />
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label="حذف الصورة"
              className="absolute left-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/55 text-[13px] font-bold text-white"
            >
              ✕
            </button>
          </div>
        ) : null}
        <button
          type="button"
          onClick={() => ref.current?.click()}
          className="flex h-20 min-w-[92px] flex-1 flex-col items-center justify-center gap-1 rounded-xl border-[1.4px] border-dashed border-[rgba(139,92,246,.45)] bg-blush2 px-2 text-[13px] font-extrabold text-rosedeep"
        >
          {busy ? (
            <span>بنرفع…</span>
          ) : (
            <>
              <span className="text-[17px] leading-none">+</span>
              <span className="text-center leading-tight">{value ? "غيّري الصورة" : "صورة من الموبايل"}</span>
              <span className="text-[11px] font-bold text-soft">
                <T ar="من المعرض أو الكاميرا" />
              </span>
            </>
          )}
        </button>
      </div>
      {hint ? <div className="mt-1 text-[13px] font-semibold text-muted">{hint}</div> : null}
      {error ? <div className="mt-1 text-[13px] font-bold text-danger">{error}</div> : null}
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files)} />
    </div>
  );
}
