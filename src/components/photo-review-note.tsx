import { T } from "./t";
import type { PhotoReviewRow } from "@/lib/photo-review";

/**
 * What an owner sees about a photo she just uploaded.
 *
 * The photo is on her own screen at once, so she is never left wondering whether the
 * upload worked; this says what happens next — waiting for review, or turned down with
 * the reason an admin wrote, word for word — and that it is not on her public page yet.
 */

export function PhotoReviewChip({ state }: { state?: PhotoReviewRow }) {
  if (!state || state.status === "APPROVED") return null;
  const waiting = state.status === "PENDING";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
        waiting ? "bg-ambersoft text-warn" : "bg-dangersoft text-danger"
      }`}
    >
      {waiting ? <T ar="قيد المراجعة" /> : <T ar="مرفوضة" />}
    </span>
  );
}

export function PhotoReviewNote({
  items,
  className = "mx-[22px] mt-3",
}: {
  items: { image: string; label: string; state?: PhotoReviewRow }[];
  className?: string;
}) {
  const rows = items.filter((it) => it.state && it.state.status !== "APPROVED");
  if (!rows.length) return null;
  return (
    <div className={`${className} rounded-2xl bg-card p-3 shadow-soft`}>
      <div className="text-[13px] font-bold"><T ar="صور مستنية المراجعة" /></div>
      <p className="mt-1 text-[12px] font-semibold leading-relaxed text-muted">
        <T ar="الصور دي اترفعت ومش ظاهرة للعملاء لحد ما الإدارة توافق عليها. اللي اترفض بيوصلك سببه تحت، وتقدري ترفعي صورة تانية." />
      </p>
      <div className="mt-2 space-y-1.5">
        {rows.map((it) => (
          <div key={it.image} className="flex items-center gap-2 rounded-xl bg-sheets p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.image} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[12px] font-bold">{it.label}</span>
                <PhotoReviewChip state={it.state} />
              </div>
              {it.state?.status === "REJECTED" && it.state.reason ? (
                <div className="mt-0.5 text-[11px] font-semibold leading-relaxed text-danger">
                  <T ar="السبب:" /> {it.state.reason}
                </div>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
