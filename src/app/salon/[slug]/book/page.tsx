import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { getSalon } from "@/lib/queries";
import { BookingForm } from "./booking-form";
import { TopBar } from "@/components/ui";
import { clockIn, dayNameIn, partsIn, tzCity, utcFromZoned } from "@/lib/format";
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
  const taken = await db.booking.findMany({
    where: { salonId: salon.id, startsAt: { gte: now }, status: { in: ["PENDING", "CONFIRMED"] } },
    select: { startsAt: true, staffId: true },
  });
  const busy = new Map<string, Set<string>>();
  for (const t of taken) {
    if (!t.staffId) continue;
    const key = t.startsAt.toISOString();
    const set = busy.get(key) ?? new Set<string>();
    set.add(t.staffId);
    busy.set(key, set);
  }
  const team = salon.staff.map((st) => st.id);

  const slots: { iso: string; day: number; label: string; staffIds: string[] }[] = [];
  const days: { index: number; weekday: string; dayNum: string }[] = [];
  for (let d = 0; d < 6; d++) {
    const base = new Date(now.getTime() + d * 86400000);
    const p = partsIn(base, tz);
    days.push({ index: d, weekday: dayNameIn(base, locale, tz), dayNum: String(p.d) });
    for (const h of [11, 12, 14, 16, 18, 19]) {
      for (const min of [0, 30]) {
        const slot = utcFromZoned(tz, p.y, p.m, p.d, h, min);
        if (slot <= now) continue;
        const iso = slot.toISOString();
        const free = team.length === 0 ? [] : team.filter((id) => !busy.get(iso)?.has(id));
        if (team.length > 0 && free.length === 0) continue;
        slots.push({ iso, day: d, label: clockIn(slot, locale, tz), staffIds: free });
      }
    }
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
        slots={slots}
        days={days}
        timezone={tz}
        tzLabel={tz === "Africa/Cairo" ? null : tzCity(tz)}
        staff={salon.staff.map((st) => ({ id: st.id, name: st.name, title: st.title, photo: st.photo, rating: st.rating }))}
      />
      <CustomerNav pending={pending} />
    </div>
  );
}
