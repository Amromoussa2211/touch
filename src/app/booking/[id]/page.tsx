import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getLocale } from "@/lib/locale";
import { pick, translate } from "@/lib/i18n";
import { currentUser } from "@/lib/session";
import { BtnLink, Pill, TopBar, WaButton } from "@/components/ui";
import { IconCalendar, IconCheck, IconPin, IconWhatsApp } from "@/components/icons";
import Image from "next/image";
import { formatEGP } from "@/lib/money";
import { clock, longDate, tzCity, clockIn, longDateIn, shortDateIn } from "@/lib/format";
import { bookingTarget, supportConfigured, supportLink } from "@/lib/whatsapp";
import { T } from "@/components/t";
import { Clock, LongDate, Price } from "@/components/l10n";
import { PushPrompt } from "@/components/push-prompt";
import { ReceiptMark, type ReceiptState } from "@/components/receipt-mark";
import { hasPushSubscription } from "@/lib/notifications";
import { Avatar } from "@/components/avatar";
import { hiddenImageUrls } from "@/lib/queries";

export default async function ConfirmPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ moved?: string; error?: string }>;
}) {
  const locale = await getLocale();
  const t = (ar: string) => translate(locale, ar);
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const { id } = await params;
  const sp = await searchParams;
  const booking = await db.booking.findUnique({
    where: { id },
    include: { salon: true, service: true, staff: true, payment: true },
  });
  if (!booking) notFound();
  if (booking.customerId !== user.id) redirect("/bookings");

  // her portrait follows the same rule as the picker she was chosen from: a photo still
  // waiting for review is not published here either, and her initial stands in for it
  const staffPhoto = booking.staff?.photo ?? null;
  const hiddenStaff = staffPhoto ? await hiddenImageUrls([staffPhoto]) : new Set<string>();

  const loyalty = await db.loyaltyCard.findUnique({
    where: { salonId_customerId: { salonId: booking.salonId, customerId: user.id } },
  });
  const pushOn = await hasPushSubscription(user.id);

  const STATUS: Record<string, { l: string; tone: "amber" | "green" | "grey" | "red" }> = {
    PENDING: { l: "بانتظار الرد", tone: "amber" },
    CONFIRMED: { l: "مؤكد", tone: "green" },
    COMPLETED: { l: "خلصت", tone: "grey" },
    DECLINED: { l: "اتاعتذر", tone: "red" },
    CANCELLED: { l: "اتلغى", tone: "grey" },
    NO_SHOW: { l: "ماجتش", tone: "red" },
    UNRESOLVED: { l: "من غير تأكيد", tone: "grey" },
  };
  const st = STATUS[booking.status] ?? STATUS.PENDING;
  const pending = booking.status === "PENDING";
  // a cancelled, declined or missed booking is not a request on its way: it reads as closed
  // everywhere on this screen, not as a sent message with a green button under it
  const closed = booking.status === "CANCELLED" || booking.status === "DECLINED" || booking.status === "NO_SHOW" || booking.status === "UNRESOLVED";
  // the salon booked this one itself: there is no request message of hers to show or send
  const salonMade = booking.source === "salon";
  const mark: ReceiptState =
    pending ? "waiting" : booking.status === "UNRESOLVED" ? "neutral" : closed ? "cancelled" : "done";
  const stLine =
    booking.status === "CONFIRMED"
      ? "حجزك اتأكد. مستنيينك في الميعاد"
      : booking.status === "COMPLETED"
        ? "الزيارة دي خلصت. شكراً ليكي"
        : booking.status === "DECLINED"
          ? "الصالون اعتذر عن الحجز ده. جرّبي ميعاد تاني"
          : booking.status === "CANCELLED"
            ? "الحجز ده اتلغى"
            : booking.status === "NO_SHOW"
              ? "الحجز ده ماجتش"
              : booking.status === "UNRESOLVED"
                ? "محدش سجل إنك حضرتي ولا إنك مجتش، فالحجز اتقفل من غير تأكيد — من غير ختم ومن غير تقييم. لو حصلت الزيارة كلمي الصالون."
                : "حجزك لسه «بانتظار الرد» ومش مؤكد لحد ما يردوا";

  // while the request is pending nothing has gone anywhere yet, so the screen says
  // what is true: it is saved, and sending it on WhatsApp is hers to do. Once the salon
  // answers, the answer reaches her as an in-app notification, not as a WhatsApp message.
  const heading = pending
    ? "الحجز اتحفظ"
    : closed
      ? booking.status === "CANCELLED"
        ? "الحجز اتلغى"
        : booking.status === "DECLINED"
          ? "الصالون اعتذر"
          : booking.status === "UNRESOLVED"
            ? "الحجز اتقفل من غير تأكيد"
            : "الحجز ماجتش"
      : booking.status === "CONFIRMED"
        ? "الحجز اتأكد"
        : "الزيارة خلصت";
  const sub = closed
    ? ""
    : salonMade
      ? "الصالون هي اللي سجلت الحجز ده — أي تغيير بيوصلك إشعار في التطبيق"
      : pending
      ? booking.salon.type === "INDIVIDUAL"
        ? "ابعتي الطلب للكوافيرة على واتساب — وردّها بيوصلك إشعار في التطبيق"
        : "ابعتي الطلب للصالون على واتساب — وردّه بيوصلك إشعار في التطبيق"
      : booking.status === "CONFIRMED"
        ? "أي تغيير في الميعاد بيوصلك إشعار في التطبيق"
        : "";
  // the request goes to the salon she picked, on the salon's own published number, and a
  // row with no number at all says so instead of opening a chat that reaches nobody
  const waHref = bookingTarget(booking.whatsappText, booking.salon.whatsapp || booking.salon.phone);
  // the request is the customer's message to the salon: it is never described as sent
  const messageLabel = booking.salon.type === "INDIVIDUAL" ? "رسالة الطلب للكوافيرة" : "رسالة الطلب للصالون";

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] px-[22px] pb-10">
      <TopBar title={heading} sub={sub} back="/" />

      <div className="mt-4 flex flex-col items-center">
        <ReceiptMark state={mark} />
        {pending ? (
          <div className="mt-3 text-[13px] font-bold">
            {booking.salon.type === "INDIVIDUAL" ? <T ar="الحجز يتأكد بعد ما ترد الكوافيرة" /> : <T ar="الحجز يتأكد بعد ما يرد الصالون" />}
          </div>
        ) : null}
        <div className="mt-1 text-[13px] font-semibold text-muted"><T ar={stLine} /></div>
        {sp.moved ? (
          <div className="mt-2 rounded-xl bg-oksoft p-2 text-[13px] font-bold text-ok"><T ar="ميعادك اتغير ✓ — الصالون اتبعتله إشعار" /></div>
        ) : null}
        {sp.error === "late" ? (
          <div className="mt-2 rounded-xl bg-dangersoft p-2 text-[13px] font-bold text-danger"><T ar="الميعاد قرب خلاص — مينفعش تغيّريه بعد كده. تقدري تلغي وتكلمي الصالون." /></div>
        ) : null}
        {sp.error === "state" ? (
          <div className="mt-2 rounded-xl bg-dangersoft p-2 text-[13px] font-bold text-danger"><T ar="الحجز ده اتغير — مينفعش يتعدل دلوقتي." /></div>
        ) : null}
        {booking.status === "CANCELLED" && booking.cancelReason ? (
          <div className="mt-2 rounded-xl bg-neutralsoft p-2 text-[13px] font-bold text-soft">
            <T ar="السبب:" /> {booking.cancelReason}
            {booking.cancelledBy === "SALON" ? <T ar=" · الصالون اعتذر" /> : null}
            {booking.cancelledBy === "SYSTEM" ? <T ar=" · محدش رد في الوقت" /> : null}
          </div>
        ) : null}
      </div>

      {salonMade ? (
        <div className="mt-4 rounded-2xl border border-line bg-card p-3">
          <div className="flex items-center gap-1.5 text-[13px] font-extrabold text-soft">
            <IconCalendar size={12} /> <T ar="حجز من الصالون" /> </div>
          <div className="mt-2 text-[13px] leading-relaxed font-semibold text-ink2">
            <T ar="الحجز ده سجله الصالون — مكالمة أو زيارة من غير حجز. مفيش رسالة طلب، والحجز محفوظ في حجوزاتك زي أي حجز تاني." />
          </div>
        </div>
      ) : (
        <div className={`mt-4 rounded-2xl border p-3 ${closed ? "border-line bg-card" : "border-[#CDEBD9] bg-mintsoft"}`}>
          <div className={`flex items-center gap-1.5 text-[13px] font-extrabold ${closed ? "text-soft" : "text-ok"}`}>
            <IconWhatsApp size={12} /> <T ar={messageLabel} /> </div>
          <pre className="mt-2 whitespace-pre-wrap font-sans text-[13px] leading-relaxed font-semibold text-ink2">{booking.whatsappText}</pre>
        </div>
      )}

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
          <div className="text-[13px] leading-tight font-bold">{booking.salon.name}</div>
          <div className="text-[13px] leading-snug font-semibold text-muted">
            {booking.salon.type === "INDIVIDUAL" ? <T ar="كوافيرة مستقلة · بتيجي لك البيت" /> : <>{booking.salon.address} · <span className="whitespace-nowrap">{booking.salon.distanceKm} <T ar="كم" /></span></>}</div>
        </div>
        <Pill tone={st.tone}><T ar={st.l} /></Pill>
      </div>

      <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
        {[
          { l: "الخدمة", v: booking.service.name },
          { l: "المدة", v: <>{booking.durationMin} <T ar="دقيقة" /></> },
          {
            l: "الميعاد",
            v: (
              <>
                {longDateIn(booking.startsAt, locale, booking.salon.timezone)} · {clockIn(booking.startsAt, locale, booking.salon.timezone)}
                {booking.salon.timezone === "Africa/Cairo" ? null : (
                  <> · <T ar="بتوقيت" /> <T ar={tzCity(booking.salon.timezone)} /></>
                )}
              </>
            ),
          },
          // the name the customer picked on the booking screen, in the language she picked
          // her in: a team row can carry a different Arabic and English name, and a booking
          // that printed the other one read as a stylist she never chose
          ...(booking.staff
            ? [
                {
                  l: "الكوافيرة",
                  // the row that names her shows her face: the name alone left the one
                  // person the booking is with as the only thing on the card without a picture
                  v: (
                    <span className="flex items-center gap-1.5">
                      <Avatar
                        url={staffPhoto && !hiddenStaff.has(staffPhoto) ? staffPhoto : null}
                        name={pick(locale, booking.staff.name, booking.staff.nameEn)}
                        size={22}
                        ring={false}
                      />
                      {pick(locale, booking.staff.name, booking.staff.nameEn)}
                    </span>
                  ),
                },
              ]
            : []),
        ].map((r) => (
          <div key={r.l} className="flex items-center justify-between py-1 text-[13px]">
            <span className="font-semibold text-muted"><T ar={r.l} /></span>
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

      {pending ? <div className="mt-4">
        <h3 className="text-[13px] font-bold"><T ar="إيه اللي بعد كده" /></h3>
        <div className="mt-2 space-y-1.5">
          {[
            {
              n: 1,
              t: booking.salon.type === "INDIVIDUAL" ? "الكوافيرة ترد على طلبك" : "الصالون يرد على طلبك",
              s: "من شاشة الحجوزات، والرد بيوصلك إشعار في التطبيق",
            },
            { n: 2, t: "الحجز يتحول لـ«مؤكد»", s: "هيوصلك إشعار على الموبايل" },
            { n: 3, t: "نفكرك قبل الميعاد", s: "إشعار في التطبيق قبل ٢٤ ساعة وقبل ساعة" },
          ].map((s) => (
            <div key={s.n} className="flex items-center gap-2.5 rounded-xl bg-card p-2.5 shadow-soft">
              <span className="num flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blush text-[13px] font-extrabold text-rosedeep">{s.n}</span>
              <div>
                <div className="text-[13px] font-bold"><T ar={s.t} /></div>
                <div className="text-[13px] font-semibold text-muted"><T ar={s.s} /></div>
              </div>
            </div>
          ))}
        </div>
      </div> : null}

      {/* this screen already promises a notification when the salon answers: the
          switch that makes that promise true sits right under it */}
      <PushPrompt publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} subscribed={pushOn} compact />

      <div className="mt-4 space-y-2">
        {/* the request goes to the salon she picked. A row with no number is said out
            loud instead of opening a chat that reaches nobody. */}
        {closed || salonMade ? null : waHref ? (
          <WaButton href={waHref} label={booking.salon.type === "INDIVIDUAL" ? "ابعتي الطلب للكوافيرة على واتساب" : "ابعتي الطلب للصالون على واتساب"} />
        ) : (
          <div className="rounded-2xl bg-card p-3 shadow-soft">
            <div className="text-[13px] font-bold text-ink">
              <T ar="الصالون ده لسه مضافش رقم، فمفيش رسالة هتوصله." />
            </div>
            <div className="mt-1 text-[13px] font-semibold leading-snug text-muted">
              <T ar="حجزك محفوظ وهتلاقيه في حجوزاتك. ولو حبيتي، كلّمينا واحنا نوصلهم التفاصيل." />
            </div>
            {supportConfigured() ? (
              <a
                href={supportLink(booking.whatsappText)}
                target="_blank"
                rel="noreferrer"
                className="mt-2 flex h-10 items-center justify-center gap-1.5 rounded-xl bg-wa text-[13px] font-bold text-white"
              >
                <IconWhatsApp size={13} /> <T ar="واتساب Touch" />
              </a>
            ) : null}
          </div>
        )}
        {booking.salon.instapayUrl ? (
          <div className="rounded-2xl bg-card p-3 shadow-soft">
            <a
              href={booking.salon.instapayUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="ادفعي بإنستا باي · Pay with InstaPay"
              className="flex h-[52px] items-center justify-center rounded-xl bg-white px-5 shadow-[0_6px_14px_-8px_rgba(58,24,32,.45)]"
            >
              {/* InstaPay's own logo, from instapay.eg, used as the button itself */}
              <Image src="/instapay.png" alt="InstaPay" width={340} height={57} className="h-[24px] w-auto" />
            </a>
            <div className="mt-1.5 text-center text-[12px] font-semibold leading-snug text-muted">
              <T ar="الدفع بيتم على إنستا باي بره التطبيق. الحجز لسه مسجل «الدفع في الصالون» لحد ما الصالون تأكد إن الفلوس وصلتها." />
            </div>
          </div>
        ) : null}
        {booking.payment ? (
          <BtnLink href={`/receipt/${booking.id}`} tone="ghost"><T ar="الإيصال" /></BtnLink>
        ) : null}
        <BtnLink href="/bookings" tone="ghost"><T ar="حجوزاتي" /></BtnLink>
      </div>
    </div>
  );
}
