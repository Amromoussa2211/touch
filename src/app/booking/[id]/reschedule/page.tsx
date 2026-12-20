import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { rulesFor, timeOffFor, weekFor } from "@/lib/hours";
import { buildSlots, bookableLeadMin, busyForRange, offerCutoff } from "@/lib/slots";
import { rescheduleBooking } from "@/lib/booking-actions";
import { T } from "@/components/t";
import { TopBar } from "@/components/ui";
import { PendingButton } from "@/components/pending-button";
import { dayNameIn, partsIn, clockIn, longDateIn } from "@/lib/format";

export const dynamic = "force-dynamic";

/**
 * Moving an appointment instead of cancelling it. The slots come from the same
 * engine as the booking screen, with her own booking taken out of the way, so a
 * moved appointment can never land on top of another one.
 */
export default async function ReschedulePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const { id } = await params;
  const sp = await searchParams;
  const booking = await db.booking.findUnique({ where: { id }, include: { salon: true, service: true } });
  if (!booking || booking.customerId !== user.id) redirect("/bookings");

  const rules = rulesFor(booking.salon);
  const open = booking.status === "PENDING" || booking.status === "CONFIRMED";
  if (!open) redirect(`/booking/${id}?error=state`);
  if (booking.startsAt.getTime() - Date.now() < rules.rescheduleWindowMin * 60000) redirect(`/booking/${id}?error=late`);

  const tz = booking.salon.timezone;
  const now = new Date();
  const week = await weekFor(booking.salon);
  const timeOff = await timeOffFor(booking.salonId);
  const team = await db.staffMember.findMany({ where: { salonId: booking.salonId, isActive: true }, select: { id: true } });
  const busy = await busyForRange(booking.salonId, new Date(now.getTime() - 3600000), new Date(now.getTime() + 7 * 86400000), {
    excludeBookingId: booking.id,
    ttlMs: rules.pendingTtlMin * 60000,
    closeBeforeMs: rules.pendingCloseBeforeMin * 60000,
  });
  const slots = buildSlots({
    tz,
    week,
    timeOff,
    durationMin: booking.durationMin,
    team: team.map((t) => t.id),
    busy,
    now,
    days: 6,
    // same rule as the booking screen: no start inside the pending-close window, plus the
    // one slot step of grace that keeps an offered time acceptable while she decides
    leadMin: bookableLeadMin(rules.pendingCloseBeforeMin),
    earliest: offerCutoff(now, rules.pendingCloseBeforeMin),
  });

  const byDay = new Map<number, typeof slots>();
  for (const s of slots) byDay.set(s.day, [...(byDay.get(s.day) ?? []), s]);

  return (
    <div className="mx-auto w-full max-w-[430px] pb-24">
      <TopBar title="غيّري الميعاد" sub={`${booking.service.name} · ${booking.durationMin} دقيقة`} back={`/booking/${booking.id}`} />

      <div className="mx-5 mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="text-[13px] font-semibold text-muted"><T ar="ميعادك الحالي" /></div>
        <div className="num mt-0.5 text-[14px] font-bold">
          {longDateIn(booking.startsAt, "ar", tz)} · {clockIn(booking.startsAt, "ar", tz)}
        </div>
      </div>

      {sp.error ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger">
          {sp.error === "rate" ? <T ar="محاولات كتير في وقت قصير — استني شوية" /> : sp.error === "closed" ? <T ar="الصالون مش فاتح في الوقت ده" /> : sp.error === "off" ? <T ar="الصالون في إجازة اليوم ده" /> : <T ar="الميعاد ده مش متاح — اختاري ميعاد تاني" />}
        </div>
      ) : null}

      {byDay.size === 0 ? (
        <div className="mx-5 mt-4 rounded-2xl bg-card p-4 text-center text-[13px] font-semibold text-muted shadow-soft">
          <T ar="مفيش مواعيد فاضية في الأيام الجاية — كلمي الصالون أو استني" />
        </div>
      ) : (
        <form action={rescheduleBooking} className="mt-3">
          <input type="hidden" name="id" value={booking.id} />
          {[...byDay.entries()].map(([day, list]) => {
            const base = new Date(now.getTime() + day * 86400000);
            const p = partsIn(base, tz);
            return (
              <div key={day} className="mx-5 mt-3">
                <div className="text-[13px] font-bold">
                  {dayNameIn(base, "ar", tz)} <span className="num text-muted">{p.d}</span>
                </div>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                  {list.map((s) => (
                    <label key={s.iso} className="flex h-[38px] cursor-pointer items-center justify-center rounded-xl border border-line bg-card text-[13px] font-bold has-checked:border-ink has-checked:bg-sel has-checked:text-selfg">
                      <input type="radio" name="startsAt" value={s.iso} className="sr-only" />
                      {s.label}
                    </label>
                  ))}
                </div>
              </div>
            );
          })}
          <div className="mx-5 mt-4">
            <PendingButton className="grad-rose h-11 w-full rounded-xl text-[14px] font-bold text-white">
              <T ar="أكدي الميعاد الجديد" />
            </PendingButton>
            <p className="mt-1.5 text-center text-[13px] font-semibold text-muted">
              <T ar="الصالون هيتبعتله إشعار إن ميعادك اتغير." />
            </p>
          </div>
        </form>
      )}
    </div>
  );
}
