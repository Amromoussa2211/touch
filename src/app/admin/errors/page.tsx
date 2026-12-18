import { db } from "@/lib/db";
import { T } from "@/components/t";
import { clock, longDate } from "@/lib/format";
import { markErrorSeen } from "@/lib/error-actions";

export const dynamic = "force-dynamic";

/**
 * The errors the app caught, newest first.
 *
 * They are written by the error boundary itself, so a screen that broke for a real person
 * leaves a row here instead of only a line in a log nobody opens. Nothing is deleted:
 * an error is marked seen.
 */
export default async function ErrorsPage() {
  const [rows, unseen] = await Promise.all([
    db.appError.findMany({ orderBy: { at: "desc" }, take: 60 }),
    db.appError.count({ where: { seenAt: null } }),
  ]);

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="الأخطاء" /></h1>
        <div className="num mt-1 text-[13px] font-semibold text-white/45">
          {rows.length} <T ar="خطأ مسجل ·" /> {unseen} <T ar="لسه ماتشافوش" />
        </div>
      </div>

      <div className="mt-3 space-y-1.5 px-[22px]">
        {rows.length === 0 ? (
          <div className="rounded-xl bg-white/[.07] p-3 text-center text-[12px] font-semibold text-white/40"><T ar="مفيش أخطاء مسجلة — وده خبر حلو." /></div>
        ) : null}
        {rows.map((e) => (
          <div key={e.id} className={`rounded-xl p-2.5 ${e.seenAt ? "bg-white/[.05]" : "bg-danger/20"}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="num text-[11px] font-semibold text-white/45">{longDate(e.at, "Africa/Cairo")} · {clock(e.at, "Africa/Cairo")}</span>
              {e.seenAt ? null : (
                <form action={markErrorSeen}>
                  <input type="hidden" name="id" value={e.id} />
                  <button className="h-7 rounded-lg bg-white/15 px-2 text-[11px] font-bold text-white"><T ar="اتشوف" /></button>
                </form>
              )}
            </div>
            <div className="mt-1 break-words text-[12px] font-bold">{e.message}</div>
            <div className="num mt-0.5 text-[11px] font-semibold text-white/40">
              {e.path ?? "—"}{e.digest ? ` · ${e.digest}` : ""}{e.role ? ` · ${e.role}` : ""}
            </div>
          </div>
        ))}
      </div>

      <div className="mx-[22px] mt-3 rounded-xl bg-white/[.05] p-2.5 text-[12px] font-semibold leading-relaxed text-white/45">
        <T ar="النسخ الاحتياطي والاسترجاع موثقين في docs/BACKUP.md — قاعدة البيانات على Supabase، والصور في bucket uploads." />
      </div>
    </div>
  );
}
