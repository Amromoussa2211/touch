"use client";

import { useRef, useState } from "react";
import { T } from "@/components/t";

/**
 * Optional profile photo during signup. Skips cleanly: no photo just means the default avatar.
 */
export function AvatarPicker({ initial, hint }: { initial?: string | null; hint?: string }) {
  const [url, setUrl] = useState<string | null>(initial ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.append("files", files[0]);
      const res = await fetch("/api/uploads", { method: "POST", body });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error === "size" ? "الصورة أكبر من ٥ ميجا" : "مقدرناش نرفع الصورة، جرّبي تاني");
        return;
      }
      setUrl(data.urls[0]);
    } catch {
      setError("مقدرناش نرفع الصورة، جرّبي تاني");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="flex items-center gap-3">
      <input type="hidden" name="avatarUrl" value={url ?? ""} />
      <div className="relative h-[72px] w-[72px] shrink-0">
        {url ? (
          <img src={url} alt="" className="h-full w-full rounded-full object-cover ring-4 ring-white shadow-soft" />
        ) : (
          <span className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-rosesoft to-rose ring-4 ring-white shadow-soft">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.7" strokeLinecap="round">
              <circle cx="12" cy="9" r="3.6" />
              <path d="M5 19.5c.9-3.6 3.6-5.6 7-5.6s6.1 2 7 5.6" />
            </svg>
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="tap44 h-[34px] rounded-full bg-sel px-3 text-[13px] font-extrabold text-selfg"
          >
            {busy ? <T ar="بنرفع…" /> : url ? <T ar="غيّري الصورة" /> : <T ar="صورة من الصور" />}
          </button>
          {url ? (
            <button
              type="button"
              onClick={() => setUrl(null)}
              className="tap44 h-[34px] rounded-full border border-line bg-card px-3 text-[13px] font-extrabold text-soft"
            >
              <T ar="شيلها" />
            </button>
          ) : null}
        </div>
        <p className="mt-1 text-[13px] font-semibold text-muted"><T ar={hint ?? "اختياري — بتظهر للصالون لما يوصله حجزك"} /></p>
        {error ? <p className="mt-1 text-[13px] font-bold text-danger"><T ar={error} /></p> : null}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => upload(e.target.files)}
      />
    </div>
  );
}
