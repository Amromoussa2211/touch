import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { getSalon } from "@/lib/queries";
import { BookingForm } from "./booking-form";
import { TopBar } from "@/components/ui";
import { dayNameIn, partsIn, tzCity } from "@/lib/format";
import { dayShut, rulesFor, timeOffFor, weekFor } from "@/lib/hours";
import { buildSlots, busyForRange } from "@/lib/slots";
import { getLocale } from "@/lib/locale";
import { T } from "@/components/t";
import { CustomerNav } from "@/components/nav";
import { customerPendingCount } from "@/lib/queries";

export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ service?: string; error?: string }>;
}) {
  const locale = await getLocale();
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const pending = await customerPendingCount(user.id);
  const { slug } = await params;
  const { service, error } = await searchParams;
  const salon = await getSalon(slug);
  if (!salon) notFound();

  // every time on this screen is the salon's own wall clock, not the phone's
  const tz = salon.timezone;
  const now = new Date();
  const week = await weekFor(salon);
  const timeOff = await timeOffFor(salon.id);
  const rules = rulesFor(salon);
  const team = salon.staff.map((st) => st.id);
  // one read of the salon's live bookings covers the whole window the picker shows
  const busy = await busyForRange(salon.id, new Date(now.getTime() - 3600000), new Date(now.getTime() + 7 * 86400000), {
    ttlMs: rules.pendingTtlMin * 60000,
    closeBeforeMs: rules.pendingCloseBeforeMin * 60000,
  });

  // the engine runs per service, because the service duration decides which starts exist
  const slotsByService: Record<string, { iso: string; day: number; label: string; staffIds: string[] }[]> = {};
  for (const s of salon.services) {
    slotsByService[s.id] = buildSlots({ tz, week, timeOff, durationMin: s.durationMin, team, busy, now, days: 6, locale });
  }

  const days: { index: number; weekday: string; dayNum: string }[] = [];
  for (let d = 0; d < 6; d++) {
    const base = new Date(now.getTime() + d * 86400000);
    // a shut day is not offered as a chip at all: it used to open onto "no slots"
    if (dayShut({ tz, week, timeOff, base })) continue;
    const p = partsIn(base, tz);
    days.push({ index: d, weekday: dayNameIn(base, locale, tz), dayNum: String(p.d) });
  }

  const sage = salon.type === "SPA";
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
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الميعاد ده اتحجز قبلك — اختاري ميعاد تاني" /></div>
      ) : null}
      {error === "closed" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الصالون مش فاتح في الوقت ده — اختاري ميعاد تاني" /></div>
      ) : null}
      {error === "off" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الصالون في إجازة اليوم ده — اختاري يوم تاني" /></div>
      ) : null}
      {error === "late" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الميعاد ده قرب خلاص — اختاري ميعاد بعده بنص ساعة على الأقل" /></div>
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
        initialService={service}
        services={salon.services.map((s) => ({ id: s.id, name: s.name, durationMin: s.durationMin, price: s.price, note: s.note, popular: s.popular }))}
        slotsByService={slotsByService}
        days={days}
        timezone={tz}
        tzLabel={tz === "Africa/Cairo" ? null : tzCity(tz)}
        staff={salon.staff.map((st) => ({ id: st.id, name: st.name, title: st.title, photo: st.photo, rating: st.rating }))}
      />
      <CustomerNav pending={pending} />
    </div>
  );
}
