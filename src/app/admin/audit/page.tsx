import Link from "next/link";
import { db } from "@/lib/db";
import { T } from "@/components/t";
import { clock, longDate } from "@/lib/format";

export const dynamic = "force-dynamic";

/** what changed, who changed it, and when — written by the actions themselves */
const LABEL: Record<string, string> = {
  SALON_SUSPENDED: "إيقاف صالون",
  SALON_RESUMED: "رجوع صالون",
  SALON_VISIBILITY: "ظهور صالون",
  INVOICE_PAID: "تسجيل سداد فاتورة",
  TRANSFER_RECORDED: "تسجيل تحويل",
  SUBSCRIPTION_RENEWAL: "تعديل تجديد اشتراك",
  REVIEW_HIDDEN: "إخفاء تقييم",
  REVIEW_RESTORED: "إرجاع تقييم",
  IMAGE_HIDDEN: "إخفاء صورة",
  IMAGE_RESTORED: "إرجاع صورة",
  USER_BLOCKED: "إيقاف حساب",
  USER_RESTORED: "رجوع حساب",
  ACCOUNT_DELETED: "حذف حساب",
  PHONE_CHANGED: "تغيير رقم",
  PHONE_CHANGE_REJECTED: "رفض تغيير رقم",
  PRODUCT_SAVED: "تعديل منتج",
  PRODUCT_DELETED: "حذف منتج",
  ORDER_STATUS: "تغيير حالة طلب",
  BOOKING_ATTENDED: "تسجيل حضور زيارة",
  BOOKING_NO_SHOW: "تسجيل إن العميلة مجتش",
  BOOKING_UNRESOLVED: "حجز اتقفل من غير تأكيد",
  BOOKING_MANUAL: "حجز سجله الصالون",
  PAYMENT_RECORDED: "تسجيل دفع زيارة",
};

/** Arabic counts take four forms: 1, 2, 3-10 and 11 and up */
function events(n: number): string {
  if (n === 1) return "حدث";
  if (n === 2) return "حدثين";
  return n >= 3 && n <= 10 ? "أحداث" : "حدث";
}

/** what a change was made to, in the words an operator reads */
const TARGET_LABEL: Record<string, string> = {
  Review: "تقييم",
  Product: "منتج",
  Salon: "صالون",
  User: "حساب",
  Invoice: "فاتورة",
  Order: "طلب",
  Booking: "حجز",
  PRODUCT_IMAGE: "صورة منتج",
  SALON_COVER: "صورة غلاف صالون",
  SALON_AVATAR: "صورة صالون",
  STAFF_PHOTO: "صورة عضوة فريق",
};

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ action?: string }> }) {
  const sp = await searchParams;
  const action = sp.action && LABEL[sp.action] ? sp.action : undefined;
  const rows = await db.auditLog.findMany({
    where: action ? { action } : {},
    orderBy: { at: "desc" },
    take: 120,
  });

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="سجل التغييرات" /></h1>
        <div className="num mt-1 text-[13px] font-semibold text-white/45">
          {rows.length} <T ar={events(rows.length)} /> <T ar="· آخر 120" />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Link href="/admin/audit" className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${!action ? "bg-white/15 text-white" : "bg-white/[.06] text-white/50"}`}>
            <T ar="الكل" />
          </Link>
          {Object.entries(LABEL).map(([k, v]) => (
            <Link key={k} href={`/admin/audit?action=${k}`} className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${action === k ? "bg-white/15 text-white" : "bg-white/[.06] text-white/50"}`}>
              <T ar={v} />
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-2 space-y-1.5 px-[22px]">
        {rows.length === 0 ? (
          <div className="rounded-xl bg-white/[.07] p-3 text-center text-[12px] font-semibold text-white/40"><T ar="مفيش أحداث مسجلة لسه." /></div>
        ) : null}
        {rows.map((r) => (
          <div key={r.id} className="rounded-xl bg-white/[.07] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-bold"><T ar={LABEL[r.action] ?? r.action} /></span>
              <span className="num text-[11px] font-semibold text-white/40">{longDate(r.at, "Africa/Cairo")} · {clock(r.at, "Africa/Cairo")}</span>
            </div>
            <div className="mt-0.5 text-[12px] font-semibold text-white/50">
              {r.actorName ?? "—"} <span className="text-white/30">({r.actorRole ?? "—"})</span>
              {r.targetType ? <> · <T ar={TARGET_LABEL[r.targetType] ?? r.targetType} /></> : null}
              {r.targetId ? <> <span className="num text-white/30">{r.targetId.slice(-6)}</span></> : null}
            </div>
            {r.detail ? <div className="mt-0.5 line-clamp-2 text-[11px] font-semibold text-white/35">{r.detail}</div> : null}
          </div>
        ))}
      </div>
    </div>
  );
}
