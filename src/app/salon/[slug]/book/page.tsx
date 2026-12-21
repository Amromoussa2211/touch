import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { getSalon } from "@/lib/queries";
import { BookingForm } from "./booking-form";
import { TopBar } from "@/components/ui";
import { dayNameIn, clockIn, partsIn, tzCity } from "@/lib/format";
import { dayShut, rulesFor, timeOffFor, weekFor } from "@/lib/hours";
import { DAYS_AHEAD, bookableLeadMin, buildSlots, busyForRange, dayReasons, offerCutoff, type DayReason } from "@/lib/slots";
import { getLocale } from "@/lib/locale";
import { T } from "@/components/t";
import { CustomerNav } from "@/components/nav";
import { customerPendingCount, hiddenImageUrls, liveServices } from "@/lib/queries";

export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ service?: string; error?: string; slot?: string; staff?: string }>;
}) {
  const locale = await getLocale();
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const pending = await customerPendingCount(user.id);
  const { slug } = await params;
  const { service, error, slot: attemptedIso, staff: attemptedStaff } = await searchParams;
  const salon = await getSalon(slug);
  if (!salon) notFound();

  // The salon screen is cached for a minute, and each service row on it is a link carrying the
  // id that page was rendered with. The owner can hide or replace that service while the cached
  // page is still being served, so a link can arrive here naming a service the salon no longer
  // offers. Slots and price are decided by the service, so this screen reads the live list
  // itself: the link is a request, and it is answered against what the salon offers now.
  const services = await liveServices(salon.id);
  const requested = service ? services.find((s) => s.id === service) : undefined;
  const serviceGone = Boolean(service) && !requested;

  // every time on this screen is the salon's own wall clock, not the phone's
  const tz = salon.timezone;
  const now = new Date();
  // a refused attempt comes back with the choices she made, so the screen can keep them
  const attemptedAt = attemptedIso ? new Date(attemptedIso) : null;
  const refusedAt = attemptedAt && !Number.isNaN(attemptedAt.getTime()) ? clockIn(attemptedAt, locale, tz) : null;
  const week = await weekFor(salon);
  const timeOff = await timeOffFor(salon.id);
  const rules = rulesFor(salon);
  // the salon cannot answer a request that lands inside its own pending-close window, so
  // that window is the lead time as well: nothing inside it is offered at all
  const leadMin = bookableLeadMin(rules.pendingCloseBeforeMin);
  // the lead time is a moving line, so the screen offers nothing inside one more slot step
  // of it: a start it shows stays acceptable while the customer fills in the form
  const earliest = offerCutoff(now, rules.pendingCloseBeforeMin);
  const team = salon.staff.map((st) => st.id);
  const hidden = await hiddenImageUrls(salon.staff.map((st) => st.photo));
  // one read of the salon's live bookings covers the whole window the picker shows
  const busy = await busyForRange(salon.id, new Date(now.getTime() - 3600000), new Date(now.getTime() + (DAYS_AHEAD + 1) * 86400000), {
    ttlMs: rules.pendingTtlMin * 60000,
    closeBeforeMs: rules.pendingCloseBeforeMin * 60000,
  });

  // the engine runs per service, because the service duration decides which starts exist
  const slotsByService: Record<string, { iso: string; day: number; label: string; staffIds: string[] }[]> = {};
  // why each day is empty, per service: a closed day reads differently from a full one
  const reasonsByService: Record<string, Record<number, DayReason>> = {};
  for (const s of services) {
    const engine = { tz, week, timeOff, durationMin: s.durationMin, team, busy, now, days: DAYS_AHEAD, leadMin, earliest };
    slotsByService[s.id] = buildSlots({ ...engine, locale });
    reasonsByService[s.id] = dayReasons(engine);
  }

  // every day of the window gets a chip, shut ones included and marked: a missing chip
  // looked like a bug, and a chip that opens onto nothing explained nothing
  const days: { index: number; weekday: string; dayNum: string; month: string; closed: boolean }[] = [];
  for (let d = 0; d < DAYS_AHEAD; d++) {
    const base = new Date(now.getTime() + d * 86400000);
    const p = partsIn(base, tz);
    days.push({
      index: d,
      weekday: dayNameIn(base, locale, tz),
      dayNum: String(p.d),
      month: `${p.y}-${String(p.m).padStart(2, "0")}`,
      closed: dayShut({ tz, week, timeOff, base }),
    });
  }

  const sage = salon.type === "SPA";
  // the day chip of the refused attempt, when that day is still inside the window
  const attemptedParts = attemptedAt && !Number.isNaN(attemptedAt.getTime()) ? partsIn(attemptedAt, tz) : null;
  const attemptedDay = attemptedParts
    ? days.findIndex((d) => d.month === `${attemptedParts.y}-${String(attemptedParts.m).padStart(2, "0")}` && d.dayNum === String(attemptedParts.d))
    : -1;
  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] pb-[calc(74px+env(safe-area-inset-bottom))]">
      <TopBar
        title={locale === "en" ? `Book at ${salon.name}` : `احجزي في ${salon.name}`}
        sub={
          salon.reviewCount > 0
            ? `${salon.tagline} · ${salon.rating.toFixed(1)} ★ ${salon.reviewCount} ${locale === "en" ? "reviews" : "تقييم"}`
            : `${salon.tagline} · ${locale === "en" ? "new on Touch" : "جديدة على Touch"}`
        }
        back={`/salon/${salon.slug}`}
      />
      {error === "slot" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger">
          {refusedAt ? (
            <>
              <span className="num">{refusedAt}</span> <T ar="اتحجز قبلك — اختاري ميعاد تاني، والباقي زي ما هو" />
            </>
          ) : (
            <T ar="الميعاد ده اتحجز قبلك — اختاري ميعاد تاني" />
          )}
        </div>
      ) : null}
      {error === "closed" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الصالون مش فاتح في الوقت ده — اختاري ميعاد تاني" /></div>
      ) : null}
      {error === "off" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الصالون في إجازة اليوم ده — اختاري يوم تاني" /></div>
      ) : null}
      {error === "late" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger">
          {refusedAt ? (
            <>
              <span className="num">{refusedAt}</span> <T ar="قرب خلاص ومابقاش ينفع — اختاري ميعاد تاني، والباقي زي ما هو" />
            </>
          ) : (
            <T ar="الميعاد ده قرب خلاص — اختاري ميعاد تاني" />
          )}
        </div>
      ) : null}
      {error === "rate" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="حاولتي تحجزي كتير في وقت قصير — استني شوية وجربي تاني" /></div>
      ) : null}
      {error === "dup" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="عندك حجز تاني في نفس الميعاد — شوفيه في «حجوزاتي»" /></div>
      ) : null}
      {error === "pin" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="حددي مكانك على الخريطة الأول — الكوافيرة محتاجة تعرف المكان بالظبط" /></div>
      ) : null}
      {error === "address" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="اكتبي عنوانك بالتفصيل — الكوافيرة بتيجي عندك" /></div>
      ) : null}
      {error === "failed" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger">
          <T ar="الحجز ماتمّش — حصلت مشكلة مؤقتة. جرّبي تاني، ولو فضلت كلمي الدعم." />
          <span className="mt-0.5 block text-[11px] font-semibold" dir="ltr">The booking was not saved. Try again.</span>
        </div>
      ) : null}
      {salon.isSuspended ? (
        <div className="mx-5 mt-2 rounded-xl bg-neutralsoft p-2.5 text-[13px] font-bold text-soft"><T ar="الصالون موقوف مؤقتاً ومش بياخد حجوزات جديدة" /></div>
      ) : null}
      {salon.type === "INDIVIDUAL" ? (
        <div className="mx-5 mt-2 flex items-center gap-1.5 rounded-xl bg-blush p-2.5 text-[13px] font-bold text-rosedeep">
          <T ar="حجز خدمة منزلية — الكوافيرة بتيجي لك البيت، والدفع في الآخر" />
        </div>
      ) : null}
      <BookingForm
        salonId={salon.id}
        sage={sage}
        individual={salon.type === "INDIVIDUAL"}
        currency={salon.currency}
        travelMin={salon.travelMin}
        defaultAddress={salon.type === "INDIVIDUAL" ? (user.district ?? undefined) : undefined}
        instapayUrl={salon.instapayUrl}
        initialService={requested?.id}
        serviceGone={serviceGone}
        initialDay={attemptedDay >= 0 ? attemptedDay : undefined}
        initialSlot={attemptedIso ?? undefined}
        initialStaffId={attemptedStaff ?? undefined}
        services={services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, price: s.price, note: s.note, popular: s.popular }))}
        slotsByService={slotsByService}
        reasonsByService={reasonsByService}
        days={days}
        todayIso={`${partsIn(now, tz).y}-${String(partsIn(now, tz).m).padStart(2, "0")}-${String(partsIn(now, tz).d).padStart(2, "0")}`}
        timezone={tz}
        tzLabel={tz === "Africa/Cairo" ? null : tzCity(tz)}
        staff={salon.staff.map((st) => ({
          id: st.id,
          name: st.name,
          title: st.title,
          // a portrait still waiting for approval is not shown here either
          photo: st.photo && !hidden.has(st.photo) ? st.photo : null,
          rating: st.rating,
        }))}
      />
      <CustomerNav pending={pending} />
    </div>
  );
}
