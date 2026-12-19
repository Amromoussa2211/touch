import Link from "next/link";
import { db } from "@/lib/db";
import { T } from "@/components/t";
import { Rate } from "@/components/ui";
import { approvePhoto, clearImageFlag, flagImage, hideReview, rejectPhotoAction, restoreReview } from "@/lib/moderation-actions";
import { pendingPhotoQueue, PHOTO_TARGET_LABEL } from "@/lib/photo-review";
import { LongDate } from "@/components/l10n";
import { ReasonInput } from "@/components/reason-input";

export const dynamic = "force-dynamic";

const TARGET_LABEL: Record<string, string> = {
  PRODUCT_IMAGE: "صورة منتج",
  SALON_COVER: "صورة غلاف صالون",
  SALON_AVATAR: "صورة صالون",
  STAFF_PHOTO: "صورة عضوة فريق",
};

/**
 * Moderation: reviews and images, each with a reason.
 *
 * Hiding never deletes. The review stays and its author reads the reason on her own
 * screen; an image stays in place and the page shows a plain block instead. Restoring is
 * one press, and every action lands in the audit log.
 */
export default async function Moderation({ searchParams }: { searchParams: Promise<{ done?: string; error?: string }> }) {
  const sp = await searchParams;
  const [reviews, flags, products, salons, photos] = await Promise.all([
    db.review.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { salon: { select: { name: true } }, customer: { select: { name: true } } },
    }),
    db.mediaFlag.findMany({ where: { clearedAt: null }, orderBy: { flaggedAt: "desc" }, take: 40 }),
    db.product.findMany({ orderBy: { createdAt: "desc" }, take: 20, select: { id: true, name: true, image: true, salon: { select: { name: true } } } }),
    db.salon.findMany({ orderBy: { rating: "desc" }, take: 12, select: { id: true, name: true, coverPhoto: true, avatarUrl: true } }),
    pendingPhotoQueue(40),
  ]);
  const hidden = reviews.filter((r) => r.status === "HIDDEN").length;

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="المراجعة والإشراف" /></h1>
        <div className="num mt-1 text-[13px] font-semibold text-white/45">
          {photos.length} <T ar="صورة مستنية موافقتك ·" /> {reviews.length} <T ar="تقييم معروض ·" /> {hidden} <T ar="متخفي ·" /> {flags.length} <T ar="صورة متخفية" />
        </div>
      </div>

      {sp.done ? (
        <div className="mx-5 mt-2 rounded-xl bg-white/[.08] px-2.5 py-2 text-[13px] font-bold text-white/80">
          <T ar={sp.done === "hidden" ? "التقييم اتخفى والسبب اتبعت لصاحبته ✓" : sp.done === "restored" ? "التقييم رجع ظاهر ✓" : sp.done === "image" ? "الصورة اتخفت والسبب اتبعت لصاحب الصفحة ✓" : sp.done === "photo-ok" ? "الصورة اتنشرت وصاحبها اتبلغ ✓" : sp.done === "photo-no" ? "الصورة اترفضت والسبب اتبعت لصاحبها ✓" : "الصورة رجعت ✓"} />
        </div>
      ) : null}
      {sp.error === "reason" ? (
        <div className="mx-5 mt-2 rounded-xl bg-danger/25 px-2.5 py-2 text-[13px] font-bold text-white"><T ar="السبب مطلوب — 3 حروف على الأقل." /></div>
      ) : null}

      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.07] p-3">
        <div className="text-[13px] font-bold"><T ar="صور مستنية موافقتك" /></div>
        <p className="mt-1 text-[12px] font-semibold text-white/40">
          <T ar="الصور دي اترفعت من أصحاب الصفحات ومش ظاهرة للعملاء لحد ما توافق. الرفض لازم يكون بسبب، والسبب بيوصل لصاحب الصفحة زي ما هو." />
        </p>
        {photos.length === 0 ? (
          <div className="mt-1.5 rounded-xl bg-black/20 px-2.5 py-2 text-[12px] font-semibold text-white/40"><T ar="مفيش صور مستنية — كل اللي اترفع اتشاور عليه." /></div>
        ) : (
          <div className="mt-2 space-y-1.5">
            {photos.map((ph) => (
              <div key={ph.id} className="rounded-xl bg-black/20 p-2">
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={ph.image} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-bold text-white/80">
                      <T ar={PHOTO_TARGET_LABEL[ph.targetType as keyof typeof PHOTO_TARGET_LABEL]?.ar ?? ph.targetType} />
                      {ph.recordName ? <span className="font-semibold text-white/50"> · {ph.recordName}</span> : null}
                    </div>
                    <div className="truncate text-[11px] font-semibold text-white/45">
                      {ph.salonName ?? "—"} · <LongDate at={ph.submittedAt} tz="Africa/Cairo" />
                    </div>
                  </div>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <form action={approvePhoto}>
                    <input type="hidden" name="id" value={ph.id} />
                    <button className="h-8 rounded-lg bg-ok/20 px-2.5 text-[12px] font-bold text-okon"><T ar="موافقة — تنشر" /></button>
                  </form>
                  <form action={rejectPhotoAction} className="flex min-w-0 flex-1 items-center gap-1.5">
                    <input type="hidden" name="id" value={ph.id} />
                    <span className="min-w-0 flex-1">
                      <ReasonInput className="h-8 w-full rounded-lg bg-white/[.08] px-2 text-[11px] font-semibold text-white outline-none" placeholder="سبب الرفض" label="سبب الرفض" />
                    </span>
                    <button className="h-8 shrink-0 rounded-lg bg-rose px-2 text-[12px] font-bold text-white"><T ar="رفض" /></button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.07] p-3">
        <div className="text-[13px] font-bold"><T ar="التقييمات" /></div>
        <div className="mt-2 space-y-1.5">
          {reviews.map((r) => (
            <div key={r.id} className="rounded-xl bg-black/20 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate text-[13px] font-bold">{r.customer.name} · {r.salon.name}</span>
                <span className="flex shrink-0 items-center gap-1"><Rate value={r.rating} size={9} /></span>
              </div>
              <p className="mt-1 line-clamp-2 text-[12px] font-semibold text-white/55">{r.text}</p>
              {r.status === "HIDDEN" ? (
                <div className="mt-1 rounded-lg bg-danger/25 px-2 py-1 text-[11px] font-bold text-white">
                  <T ar="متخفي · السبب:" /> {r.hiddenReason}
                </div>
              ) : null}
              <form action={r.status === "HIDDEN" ? restoreReview : hideReview} className="mt-1.5 flex gap-1">
                <input type="hidden" name="id" value={r.id} />
                {r.status === "HIDDEN" ? (
                  <button className="h-8 rounded-lg bg-white/10 px-2 text-[12px] font-bold text-white/80"><T ar="رجّعيه" /></button>
                ) : (
                  <>
                    <span className="min-w-0 flex-1">
                      <ReasonInput className="h-8 w-full rounded-lg bg-white/[.08] px-2 text-[12px] font-semibold text-white outline-none" />
                    </span>
                    <button className="h-8 shrink-0 rounded-lg bg-rose px-2 text-[12px] font-bold text-white"><T ar="اخفيه" /></button>
                  </>
                )}
              </form>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.07] p-3">
        <div className="text-[13px] font-bold"><T ar="صور متخفية" /></div>
        {flags.length === 0 ? (
          <div className="mt-1.5 rounded-xl bg-black/20 px-2.5 py-2 text-[12px] font-semibold text-white/40"><T ar="مفيش صور متخفية دلوقتي." /></div>
        ) : (
          <div className="mt-2 space-y-1.5">
            {flags.map((f) => (
              <div key={f.id} className="flex items-center justify-between gap-2 rounded-xl bg-black/20 p-2">
                <span className="min-w-0 truncate text-[12px] font-semibold text-white/70">
                  <T ar={TARGET_LABEL[f.targetType] ?? f.targetType} /> · {f.reason}
                </span>
                <form action={clearImageFlag}>
                  <input type="hidden" name="id" value={f.id} />
                  <button className="h-8 rounded-lg bg-white/10 px-2 text-[12px] font-bold text-white/80"><T ar="رجّعيها" /></button>
                </form>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.07] p-3">
        <div className="text-[13px] font-bold"><T ar="إخفاء صورة" /></div>
        <p className="mt-1 text-[12px] font-semibold text-white/40"><T ar="اختاري صورة منتج أو صالون واكتبي السبب — السبب مطلوب (٣ حروف على الأقل) وبيوصل لصاحب الصفحة." /></p>
        <div className="mt-2 space-y-1.5">
          {products.map((p) => (
            <form key={p.id} action={flagImage} className="flex items-center gap-1.5 rounded-xl bg-black/20 p-2">
              <input type="hidden" name="targetType" value="PRODUCT_IMAGE" />
              <input type="hidden" name="targetId" value={p.id} />
              <input type="hidden" name="image" value={p.image} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.image} alt="" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
              <span className="min-w-0 flex-1 line-clamp-2 text-[12px] font-semibold text-white/70">{p.name}</span>
              <span className="shrink-0">
                <ReasonInput className="h-8 w-[92px] rounded-lg bg-white/[.08] px-2 text-[11px] font-semibold text-white outline-none" />
              </span>
              <button className="h-8 shrink-0 rounded-lg bg-white/10 px-2 text-[11px] font-bold text-white/70"><T ar="اخفي" /></button>
            </form>
          ))}
          {salons.map((s) => (
            <form key={s.id} action={flagImage} className="flex items-center gap-1.5 rounded-xl bg-black/20 p-2">
              <input type="hidden" name="targetType" value="SALON_COVER" />
              <input type="hidden" name="targetId" value={s.id} />
              <input type="hidden" name="image" value={s.coverPhoto} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.coverPhoto} alt="" className="h-8 w-8 shrink-0 rounded-lg object-cover" />
              <span className="min-w-0 flex-1 line-clamp-2 text-[12px] font-semibold text-white/70">{s.name}</span>
              <span className="shrink-0">
                <ReasonInput className="h-8 w-[92px] rounded-lg bg-white/[.08] px-2 text-[11px] font-semibold text-white outline-none" />
              </span>
              <button className="h-8 shrink-0 rounded-lg bg-white/10 px-2 text-[11px] font-bold text-white/70"><T ar="اخفي" /></button>
            </form>
          ))}
        </div>
      </div>

      <div className="mx-[22px] mt-3 flex gap-1.5">
        <Link href="/admin/audit" className="flex h-9 flex-1 items-center justify-center rounded-xl bg-white/[.07] text-[12px] font-bold text-white/70"><T ar="سجل التغييرات" /></Link>
        <Link href="/admin/bookings" className="flex h-9 flex-1 items-center justify-center rounded-xl bg-white/[.07] text-[12px] font-bold text-white/70"><T ar="كل الحجوزات" /></Link>
      </div>
    </div>
  );
}
