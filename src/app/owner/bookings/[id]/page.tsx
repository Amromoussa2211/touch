import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireOwner } from "@/lib/session";
import { ownerSalon } from "@/lib/queries";
import { db } from "@/lib/db";
import { Pill, TopBar } from "@/components/ui";
import { T } from "@/components/t";
import { Clock, LongDate, Price, ShortDate } from "@/components/l10n";
import { Avatar } from "@/components/avatar";
import { PendingButton } from "@/components/pending-button";
import { IconCash, IconCard, IconCheck, IconWhatsApp, IconChevron } from "@/components/icons";
import { getMoney, pct } from "@/lib/money-settings";
import { waLink } from "@/lib/whatsapp";
import { cancelBookingBySalon, confirmBooking, declineBooking, markAttended, markNoShow } from "@/lib/owner-actions";

export const dynamic = "force-dynamic";

const STATUS: Record<string, { l: string; tone: "amber" | "green" | "grey" | "red" }> = {
  PENDING: { l: "بانتظار الرد", tone: "amber" },
  CONFIRMED: { l: "مؤكد", tone: "green" },
  COMPLETED: { l: "خلصت", tone: "grey" },
  DECLINED: { l: "اتاعتذر", tone: "red" },
  CANCELLED: { l: "ملغي", tone: "grey" },
  NO_SHOW: { l: "مجتش", tone: "red" },
  UNRESOLVED: { l: "من غير تأكيد", tone: "grey" },
};

/**
 * One appointment, whichever day it is on.
 *
 * The dashboard's lists only ever had room for the actions of today: an appointment the
 * salon confirmed for tomorrow sat in a strip of plain text with nothing to tap, so the
 * answer ("she came", "she paid") could only be given on the day itself, from a list that
 * had already forgotten it was confirmed. This screen is the appointment itself, and it is
 * reachable from every list that shows it. The rules are the same ones the day list uses:
 * a request is answered, an appointment that has started is marked attended or missed, and
 * the money is recorded on the screen that already knows how to take it.
 */
export default async function OwnerBooking({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireOwner();
  const salon = await ownerSalon(user.id);
  if (!salon) redirect("/welcome");
  const { id } = await params;

  const booking = await db.booking.findUnique({
    where: { id },
    include: {
      customer: { select: { id: true, name: true, phone: true, avatarUrl: true, isVip: true } },
      service: { select: { name: true, durationMin: true, price: true } },
      staff: { select: { name: true, title: true } },
      payment: { select: { method: true, amount: true, createdAt: true } },
    },
  });
  if (!booking || booking.salonId !== salon.id) notFound();

  const tz = salon.timezone;
  const now = new Date();
  // the appointment's own time decides what can be answered, exactly as it does on the day list
  const started = booking.startsAt.getTime() <= now.getTime();
  const st = STATUS[booking.status] ?? STATUS.PENDING;
  const money = await getMoney();
  const commissionLine = booking.payment
    ? await db.ledgerEntry.findFirst({ where: { bookingId: booking.id, kind: "COMMISSION" } })
    : null;
  const paid = booking.payment ?? null;

  return (
    <div className="pb-8">
      <TopBar title="الحجز" sub={`${booking.customer.name} · ${booking.service.name}`} back="/owner" />

      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-kufi text-[15px] font-bold"><LongDate at={booking.startsAt} tz={tz} /></div>
            <div className="num mt-0.5 text-[13px] font-semibold text-muted">
              <Clock at={booking.startsAt} tz={tz} /> · {booking.durationMin} <T ar="دقيقة" />
            </div>
          </div>
          <div className="shrink-0 text-left">
            <div className="num font-kufi text-[16px] font-bold text-rosedeep"><Price p={booking.price} /></div>
            <Pill tone={st.tone}><T ar={st.l} /></Pill>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[13px]">
          {booking.source === "salon" ? (
            <span className="rounded-md bg-blush px-1.5 py-0.5 font-bold text-rosedeep"><T ar="من الصالون" /></span>
          ) : (
            <span className="rounded-md bg-blush px-1.5 py-0.5 font-bold text-rosedeep"><T ar="من التطبيق" /></span>
          )}
          {booking.staff ? (
            <span className="rounded-md bg-sheets px-1.5 py-0.5 font-semibold text-soft">
              <T ar="مع" /> {booking.staff.name}
            </span>
          ) : null}
        </div>
      </div>

      <Link href={`/owner/customers/${booking.customer.id}`} className="mx-[22px] mt-3 flex items-center gap-2.5 rounded-2xl bg-card p-3 shadow-soft">
        <Avatar url={booking.customer.avatarUrl} name={booking.customer.name} size={40} ring={false} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-bold">{booking.customer.name}</span>
            {booking.customer.isVip ? <Pill tone="rose">VIP</Pill> : null}
          </div>
          <div className="num text-[13px] font-semibold text-muted">{booking.customer.phone}</div>
        </div>
        <span className="flex items-center gap-1 text-[13px] font-bold text-rosedeep">
          <T ar="ملف العميلة" /> <IconChevron size={11} />
        </span>
      </Link>

      {booking.address ? (
        <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
          <div className="text-[13px] font-bold text-rosedeep"><T ar="بيتي" /></div>
          <div className="mt-1 text-[13px] font-semibold">{booking.address}</div>
          {booking.addressNote ? <div className="mt-0.5 text-[13px] font-semibold text-muted">{booking.addressNote}</div> : null}
        </div>
      ) : null}

      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-semibold text-muted">{booking.service.name}</span>
          <span className="num font-bold"><Price p={booking.price} /></span>
        </div>
        <div className="mt-1.5 flex items-center justify-between border-t border-line pt-1.5 text-[13px]">
          <span className="font-bold"><T ar="الإجمالي" /></span>
          <b className="num font-extrabold text-rosedeep"><Price p={booking.price} /></b>
        </div>
        {paid ? (
          <>
            <div className="mt-1.5 flex items-center justify-between border-t border-line pt-1.5 text-[13px]">
              <span className="flex items-center gap-1 font-bold text-ok">
                {paid.method === "CASH" ? <IconCash size={11} /> : <IconCard size={11} />}
                <T ar="مدفوع" /> {paid.method === "CASH" ? "كاش" : "كارت"}
              </span>
              <span className="num text-[13px] font-semibold text-muted">
                <ShortDate at={paid.createdAt} /> · <Clock at={paid.createdAt} tz={tz} />
              </span>
            </div>
            {commissionLine ? (
              <div className="mt-1.5 flex items-center justify-between border-t border-line pt-1.5 text-[13px]">
                <span className="font-semibold text-muted">
                  <T ar="عمولة Touch" /> {pct(commissionLine.amount / Math.max(1, booking.price))}% · <T ar="بند لوحده في كشف الحساب" />
                </span>
                <span className="num font-bold text-danger"><Price p={commissionLine.amount} /></span>
              </div>
            ) : (
              <div className="mt-1.5 border-t border-line pt-1.5 text-[13px] font-semibold text-muted">
                <T ar="الدفع كاش — من غير عمولة" />
              </div>
            )}
          </>
        ) : (
          <div className="mt-1.5 border-t border-line pt-1.5 text-[13px] font-semibold text-warn"><T ar="لسه متدفعش" /></div>
        )}
      </div>

      {booking.status === "PENDING" ? (
        <div className="mx-[22px] mt-3 rounded-2xl bg-ambersoft p-3">
          <div className="text-[13px] font-extrabold text-warn"><T ar="طلب حجز مستني ردك" /></div>
          <div className="mt-2 flex gap-2">
            <form action={confirmBooking} className="flex-1">
              <input type="hidden" name="id" value={booking.id} />
              <PendingButton className="grad-rose flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-[13px] font-bold text-white">
                <IconCheck size={12} /> <T ar="أكدي الحجز" />
              </PendingButton>
            </form>
            <form action={declineBooking} className="flex-1">
              <input type="hidden" name="id" value={booking.id} />
              <PendingButton className="h-10 w-full rounded-xl border border-line bg-card text-[13px] font-bold text-soft"><T ar="اعتذري" /></PendingButton>
            </form>
          </div>
        </div>
      ) : null}

      {booking.status === "CONFIRMED" ? (
        <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
          {started ? (
            <>
              <div className="text-[13px] font-bold"><T ar="الزيارة دي خلصت؟" /></div>
              <div className="mt-2 flex gap-2">
                <form action={markAttended} className="flex-1">
                  <input type="hidden" name="id" value={booking.id} />
                  <PendingButton className="h-10 w-full rounded-xl bg-oksoft text-[13px] font-bold text-ok"><T ar="حضرت" /></PendingButton>
                </form>
                <form action={markNoShow} className="flex-1">
                  <input type="hidden" name="id" value={booking.id} />
                  <PendingButton className="h-10 w-full rounded-xl bg-neutralsoft text-[13px] font-bold text-soft"><T ar="مجتش" /></PendingButton>
                </form>
              </div>
              {!paid ? (
                <Link
                  href={`/owner/customers/${booking.customer.id}/pay?booking=${booking.id}`}
                  className="mt-2 flex h-10 w-full items-center justify-center rounded-xl bg-blush text-[13px] font-bold text-ink2"
                >
                  <T ar="تسجيل دفع" />
                </Link>
              ) : null}
            </>
          ) : (
            <>
              <div className="rounded-xl bg-sheets p-2.5 text-center text-[13px] font-bold text-muted">
                <T ar="لسه ميعادها مجاش" /> — <T ar="الحضور والدفع بيتفتحوا من وقت الميعاد" />
              </div>
              <details className="mt-2">
                <summary className="flex h-9 cursor-pointer items-center justify-center rounded-xl bg-dangersoft text-[13px] font-bold text-danger"><T ar="إلغاء الحجز" /></summary>
                <form action={cancelBookingBySalon} className="mt-1.5 rounded-xl border border-line bg-card p-2">
                  <input type="hidden" name="id" value={booking.id} />
                  <select name="reason" className="h-8 w-full rounded-lg border border-line bg-card2 px-1.5 text-[13px] font-semibold">
                    <option value="ظرف طارئ عند الصالون">ظرف طارئ عند الصالون</option>
                    <option value="الكوافيرة مش متاحة">الكوافيرة مش متاحة</option>
                    <option value="الصالون قافل اليوم">الصالون قافل اليوم</option>
                    <option value="حاجة في العنوان أو الميعاد">حاجة في العنوان أو الميعاد</option>
                  </select>
                  <PendingButton className="mt-1.5 h-9 w-full rounded-lg bg-dangersoft text-[13px] font-bold text-danger">
                    <T ar="اعتذري وأبلغي العميلة" />
                  </PendingButton>
                </form>
              </details>
            </>
          )}
        </div>
      ) : null}

      {booking.status === "COMPLETED" && !paid ? (
        <Link
          href={`/owner/customers/${booking.customer.id}/pay?booking=${booking.id}`}
          className="mx-[22px] mt-3 flex h-10 items-center justify-center rounded-xl bg-blush text-[13px] font-bold text-ink2"
        >
          <T ar="تسجيل دفع الزيارة" />
        </Link>
      ) : null}

      {booking.cancelReason ? (
        <div className="mx-[22px] mt-3 rounded-2xl bg-dangersoft p-3 text-[13px] font-semibold text-danger">
          <T ar="سبب الإلغاء" />: {booking.cancelReason}
        </div>
      ) : null}

      <a
        href={waLink(
          booking.customer.phone,
          `${booking.customer.name}، ${booking.service.name} — ${new Intl.DateTimeFormat("ar-EG", { dateStyle: "full", timeStyle: "short", timeZone: tz }).format(booking.startsAt)}`
        )}
        target="_blank"
        rel="noreferrer"
        className="mx-[22px] mt-3 flex h-10 items-center justify-center gap-1.5 rounded-xl bg-wa text-[13px] font-bold text-white"
      >
        <IconWhatsApp size={13} /> <T ar="كلميها على واتساب" />
      </a>

      <div className="mx-[22px] mt-3 text-center text-[13px] font-semibold text-muted">
        <Link href="/owner/statement" className="font-bold text-rosedeep"><T ar="راجعي كشف الحساب" /></Link>
        {" · "}
        <T ar="عمولة Touch على الدفع بالكارت بس" /> {pct(money.commissionSalon)}%
      </div>
    </div>
  );
}
