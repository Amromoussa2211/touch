import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { customerBookings, customerBookingCounts, customerPendingCount, customerLoyalty, hiddenImageUrls } from "@/lib/queries";
import { CustomerNav, Shell } from "@/components/nav";
import { Empty, Pill, Rate } from "@/components/ui";
import { CancelBooking } from "@/components/cancel-booking";
import { formatEGP } from "@/lib/money";
import { clock, longDate, clockIn, longDateIn, shortDateIn } from "@/lib/format";
import { bookingTarget } from "@/lib/whatsapp";
import { IconCheck, IconWhatsApp } from "@/components/icons";
import { T } from "@/components/t";
import { Avatar } from "@/components/avatar";
import { Clock, DateBadge, LongDate, Price } from "@/components/l10n";
import { getLocale } from "@/lib/locale";
import { pick, translate } from "@/lib/i18n";

const STATUS: Record<string, { l: string; tone: "amber" | "green" | "grey" | "red" }> = {
  PENDING: { l: "بانتظار الرد", tone: "amber" },
  CONFIRMED: { l: "مؤكد", tone: "green" },
  // a visit that happened reads as success, one nobody ever confirmed as a question, and a
  // cancelled one stays neutral: three states, three looks, and cancelled is never green
  COMPLETED: { l: "خلصت", tone: "green" },
  DECLINED: { l: "اعتذر", tone: "red" },
  CANCELLED: { l: "ملغي", tone: "grey" },
  NO_SHOW: { l: "مجتش", tone: "red" },
  UNRESOLVED: { l: "من غير تأكيد", tone: "amber" },
};

const CANCEL_WINDOW_MS = 2 * 60 * 60 * 1000;

/** the salon's own line for this booking, or null when the row has no number */
function bookingWa(b: any, fallbackText: string) {
  return bookingTarget(b.whatsappText || fallbackText, b.salon.whatsapp || b.salon.phone);
}

export default async function Bookings({ searchParams }: { searchParams: Promise<{ error?: string; cancelled?: string }> }) {
  const locale = await getLocale();
  const t = (ar: string) => translate(locale, ar);
  const sp = await searchParams;
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const [all, pending, loyalty] = await Promise.all([customerBookings(user.id), customerPendingCount(user.id), customerLoyalty(user.id)]);
  // the list is capped at 40, so its length is not a total: the header counts the table
  const counts = await customerBookingCounts(user.id);
  const now = new Date();
  // her stylist's portrait, asked once for the whole list: a photo still waiting for review is
  // not published on this screen either, and her initial stands in for it
  const hidden = await hiddenImageUrls(all.map((b) => b.staff?.photo));
  const staffPhoto = (b: { staff?: { photo?: string | null } | null }) =>
    b.staff?.photo && !hidden.has(b.staff.photo) ? b.staff.photo : null;
  // a declined booking is not still coming: it belongs with the past visits, not the upcoming ones
  const upcoming = all.filter((b) => b.startsAt >= now && b.status !== "COMPLETED" && b.status !== "CANCELLED" && b.status !== "DECLINED");
  const past = all.filter((b) => !upcoming.includes(b)).slice(0, 12);

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <div className="px-[22px] pt-5">
        <div className="flex items-center gap-2.5">
          <Avatar url={user.avatarUrl} name={user.name} size={34} ring={false} />
          <h1 className="font-kufi text-[19px] font-bold"><T ar="حجوزاتي" /></h1>
        </div>
        <div className="mt-1 text-[13px] font-semibold text-muted">
          <span className="num">{counts.upcoming}</span> <T ar="جاي ·" /> <span className="num">{counts.past}</span> <T ar="فاتوا ·" /> {" "}
          {loyalty ? (
            <>
              <span className="num">{loyalty.stamps}</span> <T ar="ختم في" /> {locale === "en" && loyalty.salon.nameEn ? loyalty.salon.nameEn : loyalty.salon.name}
            </>
          ) : (
            <T ar="مفيش كارت أختام لسه" />
          )}
        </div>
      </div>

      {sp.cancelled ? <div className="mx-[22px] mt-3 rounded-xl bg-neutralsoft p-2.5 text-[13px] font-bold text-soft"><T ar="تم إلغاء الحجز" /></div> : null}
      {sp.error === "late" ? (
        <div className="mx-[22px] mt-3 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"> <T ar="الإلغاء بيتقفل قبل الميعاد بساعتين — كلمي الصالون على واتساب" /> </div>
      ) : null}
      {sp.error === "state" ? (
        <div className="mx-[22px] mt-3 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الحجز ده مش قابل للإلغاء من التطبيق" /></div>
      ) : null}

      <div className="mt-4 px-[22px]">
        <h3 className="text-[13px] font-bold"><T ar="الجاي" /></h3>
      </div>
      <div className="mt-2 space-y-2 px-[22px]">
        {upcoming.length === 0 ? <Empty text="مفيش حجوزات جاية — ابحثي عن صالون واحجزي" /> : null}
        {upcoming.map((b) => (
          <div key={b.id} className="relative rounded-2xl bg-card p-3 shadow-soft">
            <Link href={`/booking/${b.id}`} aria-label={t("تفاصيل الحجز")} className="absolute inset-0 z-0 rounded-2xl" />
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-start gap-2">
                <DateBadge at={b.startsAt} tz={b.salon.timezone} />
                <div className="min-w-0">
                  <div className="text-[13px] leading-tight font-bold">{locale === "en" && b.salon.nameEn ? b.salon.nameEn : b.salon.name}</div>
                  <div className="truncate text-[13px] font-semibold text-muted">
                    {locale === "en" && b.service.nameEn ? b.service.nameEn : b.service.name} · <span className="num">{b.durationMin}</span> <T ar="دقيقة" /> </div>
                  {/* the booking names the stylist she chose, so it shows her face as well */}
                  {b.staff ? (
                    <div className="mt-1 flex items-center gap-1.5">
                      <Avatar url={staffPhoto(b)} name={pick(locale, b.staff.name, b.staff.nameEn)} size={18} ring={false} />
                      <span className="truncate text-[13px] font-bold text-ink2">{pick(locale, b.staff.name, b.staff.nameEn)}</span>
                    </div>
                  ) : null}
                  {/* the status sits on its own line, so it cannot crowd the time and the price */}
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    {b.startsAt < now && (b.status === "PENDING" || b.status === "CONFIRMED") ? (
                      <Pill tone="red"><T ar="فات ميعاده" /></Pill>
                    ) : (
                      <Pill tone={STATUS[b.status].tone}><T ar={STATUS[b.status].l} /></Pill>
                    )}
                    {b.source === "salon" ? <Pill tone="grey"><T ar="سجّله الصالون" /></Pill> : null}
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-blush px-2.5 py-1.5">
              <span className="num text-[13px] font-extrabold text-rosedeep"><Clock at={b.startsAt} tz={b.salon.timezone} /></span>
              <span className="num text-[13px] font-extrabold"><Price p={b.price} currency={(b.salon.currency ?? "EGP") as any} /></span>
            </div>
            <div className="relative z-10 mt-2 flex gap-2">
              {(() => {
                const wa = bookingWa(
                  b,
                  `${t("مساء الخير، بخصوص حجز")} ${b.service.name} ${t("يوم")} ${longDateIn(b.startsAt, locale, b.salon.timezone)}`,
                );
                // the request is only still a request while the slot is ahead: a booking that
                // already passed does not shout a green "send it" button over its own status
                const live = b.startsAt >= now && (b.status === "PENDING" || b.status === "CONFIRMED");
                return live && wa ? (
                  <a
                    href={wa}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-wa text-[13px] font-bold text-white"
                  >
                    <IconWhatsApp size={13} /> <T ar="ابعتي الطلب على واتساب" />
                  </a>
                ) : live ? (
                  <span className="flex h-9 flex-1 items-center justify-center rounded-xl border border-line bg-sheets px-2 text-center text-[13px] font-bold text-muted">
                    <T ar="الصالون مش حاطط رقم" />
                  </span>
                ) : (
                  <Link href={`/salon/${b.salon.slug}`} className="flex h-9 flex-1 items-center justify-center rounded-xl border border-line bg-card text-[13px] font-bold text-soft">
                    <T ar={b.salon.type === "INDIVIDUAL" ? "بطاقة الكوافيرة" : "بطاقة الصالون"} />
                  </Link>
                );
              })()}
              {(b.status === "PENDING" || b.status === "CONFIRMED") && b.startsAt.getTime() - now.getTime() >= CANCEL_WINDOW_MS ? (
                <div className="flex-1">
                  <div className="flex gap-1.5">
                    <Link href={`/booking/${b.id}/reschedule`} className="grid h-9 flex-1 place-items-center rounded-xl border border-line bg-card text-[13px] font-bold text-soft">
                      <T ar="غيّري الميعاد" />
                    </Link>
                    <div className="flex-1"><CancelBooking id={b.id} /></div>
                  </div>
                </div>
              ) : (b.status === "PENDING" || b.status === "CONFIRMED") && b.startsAt.getTime() - now.getTime() < CANCEL_WINDOW_MS ? (
                <div className="flex h-9 flex-1 items-center justify-center rounded-xl border border-line bg-sheets text-[13px] font-bold text-muted"> <T ar="الإلغاء بيتقفل قبل الميعاد بساعتين" /> </div>
              ) : (
                <Link href={`/salon/${b.salon.slug}`} className="flex h-9 flex-1 items-center justify-center rounded-xl border border-line bg-card text-[13px] font-bold text-soft"> <T ar={b.salon.type === "INDIVIDUAL" ? "بطاقة الكوافيرة" : "بطاقة الصالون"} /> </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 px-[22px]">
        <h3 className="text-[13px] font-bold"><T ar="زيارات فاتت" /></h3>
      </div>
      <div className="mt-2 space-y-1.5 px-[22px]">
        {past.map((b) => (
          <div key={b.id} className="relative flex items-center justify-between rounded-xl bg-card px-3 py-2 shadow-soft">
            <Link href={`/booking/${b.id}`} aria-label={t("تفاصيل الحجز")} className="absolute inset-0 z-0 rounded-xl" />
            <div className="flex min-w-0 items-center gap-2">
              {b.staff ? <Avatar url={staffPhoto(b)} name={pick(locale, b.staff.name, b.staff.nameEn)} size={26} ring={false} /> : null}
              <div className="min-w-0">
              <div className="text-[13px] leading-tight font-bold">{locale === "en" && b.salon.nameEn ? b.salon.nameEn : b.salon.name}</div>
              <div className="truncate text-[13px] font-semibold text-muted">
                {locale === "en" && b.service.nameEn ? b.service.nameEn : b.service.name}
              </div>
              {/* her name stays whole: the line may wrap between the date and the time, but never
                  inside the name, which is what split a surname onto a line of its own */}
              <div className="num text-[13px] font-semibold text-muted"><LongDate at={b.startsAt} tz={b.salon.timezone} /> · <Clock at={b.startsAt} tz={b.salon.timezone} />{b.staff ? <> · <span className="whitespace-nowrap">{pick(locale, b.staff.name, b.staff.nameEn)}</span></> : null}</div>
              {b.source === "salon" ? <div className="text-[13px] font-bold text-rosedeep"><T ar="سجّله الصالون" /></div> : null}
              </div>
            </div>
            {/* the amount sits above the state instead of beside it: that gives the line its
                width back, so the date, the time and her whole name fit on one line at 390 */}
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="num text-[13px] font-extrabold"><Price p={b.price} currency={(b.salon.currency ?? "EGP") as any} /></span>
              {b.startsAt < now && (b.status === "PENDING" || b.status === "CONFIRMED") ? (
                <Pill tone="red"><T ar="فات ميعاده" /></Pill>
              ) : (
                <Pill tone={STATUS[b.status].tone}><T ar={STATUS[b.status].l} /></Pill>
              )}
              {b.review ? (
                <Pill tone="green"><T ar="اتقيّمت" /></Pill>
              ) : user.role !== "CUSTOMER" || b.status !== "COMPLETED" ? null : (
                <Link href={`/bookings/${b.id}/review`} className="relative z-10 flex h-7 items-center rounded-lg bg-blush px-2 text-[13px] font-bold text-rosedeep">
                  <T ar="قيّمي" />
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      {loyalty ? (
        <div className="mx-[22px] mt-4 rounded-2xl bg-card p-3 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold"><T ar="بطاقة أختامك ·" /> {locale === "en" && loyalty.salon.nameEn ? loyalty.salon.nameEn : loyalty.salon.name}</span>
            <span className="num text-[13px] font-extrabold text-rosedeep">{loyalty.stamps} <T ar="من" /> {loyalty.total}</span>
          </div>
          <div className="mt-1.5 flex gap-1">
            {Array.from({ length: loyalty.total }).map((_, i) => (
              <span key={i} className={`flex h-[18px] flex-1 items-center justify-center rounded-[3px] text-[13px] font-bold ${i < loyalty.stamps ? "grad-rose text-white" : "bg-blush2 text-muted"}`}>
                {i < loyalty.stamps ? <IconCheck size={8} /> : i + 1}
              </span>
            ))}
          </div>
          {loyalty.stamps >= loyalty.total ? (
            <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-oksoft px-2.5 py-1.5 text-[13px] font-extrabold text-ok">
              <IconCheck size={10} /> <T ar="مبروك — مكافأتك جاهزة: خدمة مجانية عند زيارتك الجاية" />
            </div>
          ) : (
            <div className="mt-1.5 text-[13px] font-semibold text-muted"><T ar="فاضل" /> {locale === "en" ? `${loyalty.total - loyalty.stamps} ${loyalty.total - loyalty.stamps === 1 ? "visit" : "visits"} and get a free service` : (loyalty.total - loyalty.stamps === 1 ? "زيارة واحدة وتاخدي خدمة مجانية" : `${loyalty.total - loyalty.stamps} زيارات وتاخدي خدمة مجانية`)}</div>
          )}
        </div>
      ) : null}
    </Shell>
  );
}
