import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { formatEGP } from "@/lib/money";
import { bookingRef } from "@/lib/receipt";
import { getLocale } from "@/lib/locale";
import { clock, longDate } from "@/lib/format";
import { ReceiptMark, type ReceiptState } from "@/components/receipt-mark";

export const dynamic = "force-dynamic";

/**
 * The receipt for one booking, in Arabic with the English under every line.
 *
 * It is a record, not a claim: it only exists once a payment is recorded, it says who
 * paid what, and it never says more than the salon actually recorded. Only the customer
 * who booked it, the salon it belongs to and the platform admin can open it.
 */
export default async function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const { id } = await params;
  const locale = await getLocale();

  const booking = await db.booking.findUnique({
    where: { id },
    include: {
      salon: { select: { id: true, name: true, nameEn: true, ownerId: true, currency: true, timezone: true } },
      service: { select: { name: true, nameEn: true } },
      staff: { select: { name: true, nameEn: true } },
      customer: { select: { id: true, name: true } },
      payment: true,
    },
  });
  if (!booking) notFound();

  const isCustomer = booking.customerId === user.id;
  const isSalon = !!booking.salon.ownerId && booking.salon.ownerId === user.id;
  if (!isCustomer && !isSalon && user.role !== "SUPER_ADMIN") notFound();

  const en = locale === "en";
  const salonName = en && booking.salon.nameEn ? booking.salon.nameEn : booking.salon.name;
  const serviceName = en && booking.service.nameEn ? booking.service.nameEn : booking.service.name;
  const staffName = booking.staff ? (en && booking.staff.nameEn ? booking.staff.nameEn : booking.staff.name) : null;
  const paid = booking.payment;
  const method = paid?.method === "CARD" ? "CARD" : "CASH";
  // a cancelled booking is not a thank-you: the header carries the booking's real state
  const BOOKING_LABEL: Record<string, { ar: string; en: string }> = {
    PENDING: { ar: "الحجز مستني تأكيد الصالون", en: "Waiting for the salon to confirm" },
    CONFIRMED: { ar: "الحجز مؤكد", en: "Booking confirmed" },
    COMPLETED: { ar: "الحجز خلص", en: "Booking completed" },
    CANCELLED: { ar: "الحجز اتلغى", en: "Booking cancelled" },
    DECLINED: { ar: "الصالون رفض الحجز", en: "The salon declined the booking" },
    NO_SHOW: { ar: "الحجز متحضرش", en: "Booking missed" },
    UNRESOLVED: { ar: "الحجز اتقفل من غير تأكيد", en: "Closed without a confirmed visit" },
  };
  const bookingLabel = BOOKING_LABEL[booking.status] ?? { ar: booking.status, en: booking.status };
  const mark: ReceiptState =
    booking.status === "CONFIRMED" || booking.status === "COMPLETED"
      ? "done"
      : booking.status === "UNRESOLVED"
        ? "neutral"
        : booking.status === "CANCELLED" || booking.status === "DECLINED" || booking.status === "NO_SHOW"
          ? "cancelled"
          : "waiting";
  const ref = bookingRef(booking.id);

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] bg-[#FAF8FF] px-[18px] pb-10 pt-4 text-[#3A2229]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#6D3FD6] text-[15px] font-extrabold text-[#FAF8FF]">T</span>
          <span className="text-[17px] font-extrabold">Touch</span>
          <span className="text-[11px] font-bold text-[#6D3FD6]/85">لمسة</span>
        </div>
        <span className="rounded-full bg-[#EDE7FE] px-2.5 py-1 text-[10px] font-bold text-[#6B5158]">إيصال دفع · Payment receipt</span>
      </div>

      <div className="mt-3 rounded-[18px] border border-[#EDE7FE] bg-white px-4 py-5 text-center shadow-[0_10px_26px_-14px_rgba(58,24,32,.35)]">
        <ReceiptMark state={mark} />
        <div className="mt-2 text-[18px] font-extrabold">{bookingLabel.ar}</div>
        <div className="mt-0.5 text-[11px] font-semibold text-[#6B5158]">{bookingLabel.en}</div>
        {paid ? (
          <>
            <div className="mt-3 flex items-baseline justify-center gap-1.5 text-[#6D3FD6]">
              <b className="num text-[34px] font-extrabold leading-none">{formatEGP(paid.amount).replace(/\s*ج\.م/, "")}</b>
              <span className="text-[13px] font-extrabold">ج.م <i className="not-italic text-[10px] font-semibold text-[#5E4B52]">EGP</i></span>
            </div>
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#E7F5EC] px-2.5 py-1 text-[11px] font-bold text-[#0F6B3B]">
              <i className="inline-block h-1.5 w-1.5 rounded-full bg-[#12864A]" />
              اتدفع في الصالون · Paid at the salon
            </div>
          </>
        ) : (
          <div className="mt-3 text-[13px] font-bold text-[#6D3FD6]">لسه مفيش دفعة متسجلة على الحجز ده · No payment recorded yet</div>
        )}
      </div>

      <div className="mt-3 rounded-[16px] border border-[#EDE7FE] bg-white px-3.5 py-1 shadow-[0_6px_18px_-14px_rgba(58,24,32,.3)]">
        {[
          { k: "الصالون", ke: "Salon", v: salonName },
          { k: "الخدمة", ke: "Service", v: serviceName },
          ...(staffName ? [{ k: "الكوافيرة", ke: "Stylist", v: staffName }] : []),
          { k: "التاريخ", ke: "Date", v: longDate(booking.startsAt, booking.salon.timezone) },
          { k: "الميعاد", ke: "Time", v: `${clock(booking.startsAt, booking.salon.timezone)} · ${booking.durationMin} دقيقة` },
          { k: "طريقة الدفع", ke: "Payment", v: method === "CARD" ? "كارت على ماكينة الصالون" : "كاش في الصالون" },
          { k: "العميلة", ke: "Customer", v: booking.customer.name },
          { k: "رقم الحجز", ke: "Booking ref", v: ref },
        ].map((row) => (
          <div key={row.ke} className="flex items-center justify-between gap-3 border-b border-dashed border-[rgba(58,34,41,.09)] py-2 last:border-b-0">
            <span className="whitespace-nowrap text-[11px] font-semibold text-[#6B5158]">
              {row.k}
              <em className="mt-0.5 block text-[9px] not-italic text-[#5E4B52]" dir="ltr">{row.ke}</em>
            </span>
            <span className="text-right text-[12px] font-bold text-[#3A2229]">
              {row.v}
              {row.ke === "Payment" ? <em className="mt-0.5 block text-[9px] font-semibold not-italic text-[#5E4B52]" dir="ltr">{method === "CARD" ? "Card at the salon" : "Cash at the salon"}</em> : null}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 rounded-[14px] bg-[#6D3FD6] px-3 py-2 text-white">
        <span className="text-[10px] font-semibold text-white/90">
          الإيصال كامل على اللينك
          <em className="block text-[9px] not-italic text-white/85" dir="ltr">Full receipt</em>
        </span>
        <span className="mono text-[10px] font-extrabold text-[#ffffff]" dir="ltr">/r/{booking.id.slice(-6).toLowerCase()}</span>
      </div>

      <p className="mt-3 rounded-[14px] bg-[#EDE7FE] px-3 py-2 text-center text-[10px] font-semibold leading-relaxed text-[#6B5158]">
        الإيصال ده بيظهر في حجزك في التطبيق بعد ما الصالون تسجّل الدفع.
        <em className="mt-0.5 block text-[9px] not-italic text-[#5E4B52]" dir="ltr">This receipt appears in your booking in the app once the salon records the payment.</em>
      </p>

      <p className="mt-4 text-center text-[9px] font-semibold leading-relaxed text-[#5E4B52]">
        Touch · لمسة — الحجز والدفع في المكان، من غير رسوم على العميلة
        <em className="mt-0.5 block text-[9px] not-italic text-[#5E4B52]" dir="ltr">Book and pay at the salon, no fees for the customer</em>
      </p>

      <div className="mt-4 text-center">
        <Link href="/bookings" className="inline-flex h-10 items-center rounded-xl bg-[#6D3FD6] px-4 text-[12px] font-bold text-[#FAF8FF]">
          حجوزاتي · My bookings
        </Link>
      </div>
    </div>
  );
}
