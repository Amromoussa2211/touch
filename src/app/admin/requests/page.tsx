import { db } from "@/lib/db";
import { approveStylist, rejectStylist, sendStylistToReview } from "@/lib/stylist-actions";
import { SERVICE_PLACE_LABEL } from "@/lib/config";
import { getMoney } from "@/lib/money-settings";
import { IconCheck, IconClose, IconStar } from "@/components/icons";
import { T } from "@/components/t";

const TONE: Record<string, string> = {
  PENDING: "bg-[#7A5B2A]/40 text-warnon",
  APPROVED: "bg-okdeep/30 text-okon",
  REJECTED: "bg-dangerdeep/40 text-dangeron",
};
const LABEL: Record<string, string> = { PENDING: "قيد المراجعة", APPROVED: "معتمدة", REJECTED: "مرفوضة" };

export default async function AdminRequests({ searchParams }: { searchParams: Promise<{ done?: string; error?: string }> }) {
  const sp = await searchParams;
  const money = await getMoney();
  const stylists = await db.salon.findMany({
    where: { type: { in: ["INDIVIDUAL", "SALON", "SPA"] } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: { owner: true, services: { orderBy: { sortOrder: "asc" } } },
  });
  const pending = stylists.filter((s) => s.status === "PENDING");

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold">
          <T ar="طلبات الانضمام" />
        </h1>
        <div className="num mt-1 text-[13px] font-semibold text-white/45">
          {pending.length}
          <T ar="مستنية المراجعة ·" />
          {stylists.filter((s) => s.status === "APPROVED").length}
          <T ar="معتمدة ·" />
          {stylists.filter((s) => s.status === "REJECTED").length}
          <T ar="مرفوضة" />
        </div>
      </div>

      {sp.done === "approved" ? (
        <div className="mx-5 mt-2 rounded-xl bg-[#1F3A2A] p-2.5 text-[13px] font-bold text-[#7FD8A0]">
          <T ar="تم اعتماد الصفحة — بقت ظاهرة في البحث واتفتحلها لوحة التحكم ✓" />
        </div>
      ) : null}
      {sp.done === "rejected" ? (
        <div className="mx-5 mt-2 rounded-xl bg-[#3A2A16]/70 p-2.5 text-[13px] font-bold text-warnon">
          <T ar="تم رفض الطلب — الكوافيرة هتشوف السبب وتقدر تعدّل وتبعت تاني" />
        </div>
      ) : null}
      {sp.done === "pending" ? (
        <div className="mx-5 mt-2 rounded-xl bg-white/10 p-2.5 text-[13px] font-bold text-white/70">
          <T ar="رجّعنا الصفحة للمراجعة — اختفت من البحث" />
        </div>
      ) : null}
      {sp.error === "reason" ? (
        <div className="mx-5 mt-2 rounded-xl bg-[#3A1F26] p-2.5 text-[13px] font-bold text-dangeron">
          <T ar="اكتبي سبب الرفض (٥ حروف على الأقل) عشان الكوافيرة تعرف تعدّل إيه" />
        </div>
      ) : null}

      {stylists.length === 0 ? (
        <div className="mx-5 mt-4 rounded-xl bg-white/[.06] p-4 text-center text-[13px] font-bold text-white/50">
          <T ar="مفيش طلبات لسه" />
        </div>
      ) : null}

      <div className="mt-3 space-y-2 px-[22px]">
        {stylists.map((s) => (
          <div key={s.id} className="rounded-xl bg-white/[.07] p-2.5">
            <div className="flex items-start gap-2.5">
              <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-white/10">
                {s.photos[0] ? <img src={s.photos[0]} alt={s.name} className="h-full w-full object-cover" /> : null}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-[13px] font-bold">{s.name}</span>
                  <span className={`shrink-0 rounded px-1 py-0.5 text-[13px] font-extrabold ${TONE[s.status]}`}>
                    <T ar={LABEL[s.status]} />
                  </span>
                </div>
                <div className="truncate text-[13px] font-semibold text-white/45">
                  {s.district} · <span dir="ltr" className="num">{s.owner?.phone ?? "—"}</span> · {SERVICE_PLACE_LABEL[s.servicePlace]}
                </div>
                <div className="num mt-0.5 text-[13px] font-semibold text-white/40">
                  {s.services.length}
                  <T ar="خدمات · من" />
                  {s.priceFrom / 100}
                  <T ar="ج ·" />
                  {s.photos.length}
                  <T ar="صور" />
                </div>
              </div>
            </div>

            {s.bio ? <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed font-semibold text-white/60">{s.bio}</p> : null}

            <div className="mt-1.5 flex flex-wrap gap-1">
              {s.specialties.map((sp) => (
                <span key={sp} className="rounded bg-white/10 px-1.5 py-0.5 text-[13px] font-extrabold text-white/70">
                  {sp}
                </span>
              ))}
            </div>

            {s.photos.length ? (
              <div className="mt-1.5 flex gap-1 overflow-hidden">
                {s.photos.slice(0, 4).map((p) => (
                  <img key={p} src={p} alt="" className="h-10 w-10 shrink-0 rounded object-cover" />
                ))}
              </div>
            ) : null}

            {s.status === "REJECTED" && s.rejectionReason ? (
              <div className="mt-1.5 rounded bg-[#3A1F26]/70 px-2 py-1 text-[13px] font-bold text-dangeron">
                <T ar="سبب الرفض:" />
                {s.rejectionReason}
              </div>
            ) : null}

            <div className="mt-2 space-y-1.5">
              {s.status !== "APPROVED" ? (
                <form action={approveStylist}>
                  <input type="hidden" name="id" value={s.id} />
                  <button
                    type="submit"
                    className="flex h-8 w-full items-center justify-center gap-1 rounded-lg bg-ok text-[13px] font-extrabold text-white"
                  >
                    <IconCheck size={11} />
                    <T ar="اعتماد الصفحة" />
                  </button>
                </form>
              ) : (
                <form action={sendStylistToReview}>
                  <input type="hidden" name="id" value={s.id} />
                  <button type="submit" className="h-7 w-full rounded-lg bg-white/10 text-[13px] font-extrabold text-white/70">
                    <T ar="إرجاع للمراجعة" />
                  </button>
                </form>
              )}

              {s.status !== "APPROVED" ? (
                <form action={rejectStylist} className="flex gap-1.5">
                  <input type="hidden" name="id" value={s.id} />
                  <input
                    name="reason"
                    placeholder="سبب الرفض…"
                    className="h-8 min-w-0 flex-1 rounded-lg bg-white/10 px-2 text-[13px] font-semibold text-white outline-none placeholder:text-white/35"
                  />
                  <button
                    type="submit"
                    className="flex h-8 shrink-0 items-center gap-1 rounded-lg bg-dangerdeep px-2.5 text-[13px] font-extrabold text-white"
                  >
                    <IconClose size={10} />
                    <T ar="رفض" />
                  </button>
                </form>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <div className="mx-5 mt-4 rounded-xl bg-white/[.05] p-2.5 text-[13px] leading-relaxed font-semibold text-white/45">
        <T ar="الاشتراك الشهري للكوافيرات:" />
        {money.subscriptionIndividual === 0 ? (
          <T ar=" بيتحدد (لسه مش متقرر) — مش بيتحسب على أي كوافيرة حالياً" />
        ) : (
          <span className="num"> {money.subscriptionIndividual / 100} ج</span>
        )}
      </div>
    </div>
  );
}
