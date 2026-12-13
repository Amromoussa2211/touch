import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getLocale } from "@/lib/locale";
import { translate } from "@/lib/i18n";
import { currentUser } from "@/lib/session";
import { BtnLink, Pill, TopBar, WaButton } from "@/components/ui";
import { IconCheck, IconPin, IconWhatsApp } from "@/components/icons";
import { formatEGP } from "@/lib/money";
import { clock, longDate, tzCity, clockIn, longDateIn, shortDateIn } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import { T } from "@/components/t";
import { Clock, LongDate, Price } from "@/components/l10n";

export default async function ConfirmPage({ params }: { params: Promise<{ id: string }> }) {
  const locale = await getLocale();
  const t = (ar: string) => translate(locale, ar);
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const { id } = await params;
  const booking = await db.booking.findUnique({
    where: { id },
    include: { salon: true, service: true, staff: true },
  });
  if (!booking) notFound();
  if (booking.customerId !== user.id) redirect("/bookings");

  const loyalty = await db.loyaltyCard.findUnique({
    where: { salonId_customerId: { salonId: booking.salonId, customerId: user.id } },
  });

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] px-[22px] pb-10">
      <TopBar
        title="بعتناه على واتساب"
        sub={booking.salon.type === "INDIVIDUAL" ? "الكوافيرة بترد عادة في 10 دقايق" : "الصالون بيرد عادة في 10 دقايق"}
        back="/"
      />

      <div className="mt-4 flex flex-col items-center">
        <div className="flex h-[64px] w-[64px] items-center justify-center rounded-full bg-oksoft text-ok">
          <IconWhatsApp size={30} />
        </div>
        <div className="mt-3 text-[13px] font-bold">
          {booking.salon.type === "INDIVIDUAL" ? <T ar="الحجز يتأكد بعد ما ترد الكوافيرة" /> : <T ar="الحجز يتأكد بعد ما يرد الصالون" />}
        </div>
        <div className="mt-1 text-[13px] font-semibold text-muted"><T ar="حجزك لسه «بانتظار الرد» ومش مؤكد لحد ما يردوا" /></div>
      </div>

      <div className="mt-4 rounded-2xl border border-[#CDEBD9] bg-mintsoft p-3">
        <div className="flex items-center gap-1.5 text-[13px] font-extrabold text-ok">
          <IconWhatsApp size={12} /> {booking.salon.type === "INDIVIDUAL" ? <T ar="الرسالة اللي اتبعتت للكوافيرة" /> : <T ar="الرسالة اللي اتبعتت للصالون" />} </div>
        <pre className="mt-2 whitespace-pre-wrap font-sans text-[13px] leading-relaxed font-semibold text-ink2">{booking.whatsappText}</pre>
      </div>

      <div className="mt-3 flex items-center gap-2.5 rounded-2xl bg-card p-2.5 shadow-soft">
        {booking.salon.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={booking.salon.avatarUrl} alt={booking.salon.name} className="h-11 w-11 shrink-0 rounded-xl object-cover" />
        ) : (
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-rosesoft to-rosedeep font-kufi text-[16px] font-bold text-white">
            {booking.salon.name.trim().slice(0, 1)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-bold">{booking.salon.name}</div>
          <div className="truncate text-[13px] font-semibold text-muted">
            {booking.salon.type === "INDIVIDUAL" ? <T ar="كوافيرة مستقلة · بتيجي لك البيت" /> : <>{booking.salon.address} · {booking.salon.distanceKm} <T ar="كم" /></>}</div>
        </div>
        <Pill tone="amber"><T ar="بانتظار الرد" /></Pill>
      </div>

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        {[
          { l: "الخدمة", v: booking.service.name },
          { l: "المدة", v: `${booking.durationMin} دقيقة` },
          {
            l: "الميعاد",
            v: `${longDateIn(booking.startsAt, locale, booking.salon.timezone)} · ${clockIn(booking.startsAt, locale, booking.salon.timezone)}${
              booking.salon.timezone === "Africa/Cairo" ? "" : ` · بتوقيت ${tzCity(booking.salon.timezone)}`
            }`,
          },
          ...(booking.staff ? [{ l: "الكوافيرة", v: booking.staff.name }] : []),
        ].map((r) => (
          <div key={r.l} className="flex items-center justify-between py-1 text-[13px]">
            <span className="font-semibold text-muted">{r.l}</span>
            <span className="num font-bold">{r.v}</span>
          </div>
        ))}
        {booking.address ? (
          <div className="mt-1 border-t border-line pt-2">
            <div className="flex items-center gap-1 text-[13px] font-extrabold text-rosedeep">
              <IconPin size={10} /> <T ar="عنوانك · الكوافيرة بتيجي عندك" />
            </div>
            <div className="mt-0.5 text-[13px] font-bold">{booking.address}</div>
            {booking.addressNote ? <div className="text-[13px] font-semibold text-muted">{booking.addressNote}</div> : null}
          </div>
        ) : null}
        <div className="mt-1 flex items-center justify-between border-t border-line pt-2">
          <span className="text-[13px] font-semibold text-muted">
            {booking.salon.type === "INDIVIDUAL" ? <T ar="الإجمالي · الدفع للكوافيرة في الآخر" /> : <T ar="الإجمالي · الدفع في الصالون" />}
          </span>
          <b className="num text-[14px] font-extrabold text-rosedeep"><Price p={booking.price} currency={(booking.salon.currency ?? "EGP") as any} /></b>
        </div>
      </div>

      {loyalty ? (
        <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold"><T ar="بطاقة أختامك ·" /> {booking.salon.name}</span>
            <span className="num text-[13px] font-extrabold text-rosedeep">{loyalty.stamps} <T ar="من" /> {loyalty.total}</span>
          </div>
          <div className="mt-1.5 flex gap-1">
            {Array.from({ length: loyalty.total }).map((_, i) => (
              <span key={i} className={`flex h-[18px] flex-1 items-center justify-center rounded-[3px] text-[13px] font-bold ${i < loyalty.stamps ? "grad-rose text-white" : "bg-blush2 text-muted"}`}>
                {i < loyalty.stamps ? <IconCheck size={8} /> : i + 1}
              </span>
            ))}
          </div>
          <div className="mt-1.5 text-[13px] font-semibold text-muted"><T ar="الختم الجديد بيتحسب بعد الزيارة · فاضل" /> {loyalty.total - loyalty.stamps} <T ar="وتاخدي خدمة مجانية" /></div>
        </div>
      ) : null}

      <div className="mt-4">
        <h3 className="text-[13px] font-bold"><T ar="إيه اللي بعد كده" /></h3>
        <div className="mt-2 space-y-1.5">
          {[
            { n: 1, t: booking.salon.type === "INDIVIDUAL" ? "الكوافيرة ترد على واتساب" : "الصالون يرد على واتساب", s: "عادة في 10 دقايق" },
            { n: 2, t: "الحجز يتحول لـ«مؤكد»", s: "هيوصلك إشعار على الموبايل" },
            { n: 3, t: "نفكرك قبل الميعاد بساعة", s: "على واتساب كمان" },
          ].map((s) => (
            <div key={s.n} className="flex items-center gap-2.5 rounded-xl bg-card p-2.5 shadow-soft">
              <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blush text-[13px] font-extrabold text-rosedeep">{s.n}</span>
              <div>
                <div className="text-[13px] font-bold">{s.t}</div>
                <div className="text-[13px] font-semibold text-muted">{s.s}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <WaButton href={waLink(booking.salon.whatsapp, booking.whatsappText)} />
        <BtnLink href="/bookings" tone="ghost"><T ar="حجوزاتي" /></BtnLink>
      </div>
    </div>
  );
}
