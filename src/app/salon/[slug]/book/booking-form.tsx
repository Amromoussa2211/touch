"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createBooking } from "@/lib/booking-actions";
import { formatEGP } from "@/lib/money";
import { IconCheck, IconCalendar, IconUsers, IconWhatsApp } from "@/components/icons";
import Image from "next/image";
import { T, useLocale } from "@/components/t";
import { translate } from "@/lib/i18n";
import { Price } from "@/components/l10n";
import { LocationPicker } from "@/components/location-picker";
import { PendingButton } from "@/components/pending-button";
import { Avatar } from "@/components/avatar";

type Service = { id: string; name: string; durationMin: number; price: number; note: string | null; popular: boolean };
type Slot = { iso: string; day: number; label: string; staffIds: string[] };
type DayReason = "open" | "closed" | "past" | "full";
type Day = { index: number; weekday: string; dayNum: string; month: string; closed: boolean };
type Staff = { id: string; name: string; title: string; photo: string | null; rating: number };

export function BookingForm({
  salonId,
  services,
  slotsByService,
  reasonsByService,
  days,
  todayIso,
  staff = [],
  timezone,
  tzLabel,
  sage,
  initialService,
  initialDay,
  initialSlot,
  initialStaffId,
  individual,
  travelMin,
  defaultAddress,
  instapayUrl,
  serviceGone,
  currency = "EGP",
}: {
  salonId: string;
  services: Service[];
  staff?: Staff[];
  timezone?: string;
  tzLabel?: string | null;
  slotsByService: Record<string, Slot[]>;
  /** why a day is empty, per service — "closed", "past" or "full" */
  reasonsByService?: Record<string, Record<number, DayReason>>;
  days: Day[];
  /** the salon's today, so the date field cannot jump into the past */
  todayIso?: string;
  sage: boolean;
  /** the link named a service the salon no longer offers: say so, never swap one in for her */
  serviceGone?: boolean;
  initialService?: string;
  /** the day chip and the picks a refused booking comes back with */
  initialDay?: number;
  initialSlot?: string;
  initialStaffId?: string;
  individual?: boolean;
  travelMin?: number;
  defaultAddress?: string;
  /** her published InstaPay link: shown only when she has one, never a dead button */
  instapayUrl?: string | null;
  currency?: string;
}) {
  const locale = useLocale();
  // the map card takes plain strings, so these two go through the dictionary here
  const t = (ar: string) => translate(locale, ar);
  // The service the link named, when the salon still offers it. A link can outlive its service:
  // the salon screen is cached, and it keeps offering the id it was rendered with after the owner
  // has hidden or replaced that service. Price, duration, stylist and the starts that exist all
  // follow the service, so nothing is picked in her place - the screen says the service is gone,
  // shows the live ones, and waits for her to choose a replacement.
  const namedId = initialService && services.some((s) => s.id === initialService) ? initialService : null;
  const firstId = services[0]?.id ?? "";
  const startId = namedId ?? (serviceGone ? "" : firstId);
  const [serviceId, setServiceId] = useState(startId);
  const [day, setDay] = useState(initialDay ?? 0);
  // a refused booking comes back with her picks still on the form. The time is kept only
  // when the freshly rendered list still offers it: a slot the server has just refused
  // must not come back looking chosen, or the next tap would fail the same way.
  const [slot, setSlot] = useState<string | null>(() => {
    const list = slotsByService[startId] ?? [];
    return initialSlot && list.some((s) => s.iso === initialSlot) ? initialSlot : null;
  });
  const [staffId, setStaffId] = useState<string | null>(() =>
    initialStaffId && staff.some((st) => st.id === initialStaffId) ? initialStaffId : null
  );
  const picked = staff.find((st) => st.id === staffId) ?? null;

  // the chosen service, and only the chosen one: there is no fallback to the first row, because
  // a screen that prints one service while sending another is exactly how a price, a duration
  // and a stylist get swapped without the customer choosing it
  const service = services.find((s) => s.id === serviceId);
  // the slots belong to the chosen service: a 120-minute treatment is not offered where a
  // 45-minute one is, because the engine clips every start by the service duration
  const slots = slotsByService[serviceId] ?? [];
  // a slot is offered when the picked stylist is free in it (or when nobody was picked)
  // the day the customer picked stays picked: it used to snap to the first day with a slot,
  // so tapping a closed or full day looked like a dead button instead of an answer
  const activeDay = day;
  const daySlots = useMemo(
    () => slots.filter((s) => s.day === activeDay && (!staffId || s.staffIds.length === 0 || s.staffIds.includes(staffId))),
    [slots, activeDay, staffId],
  );
  const chosen = slot ? slots.find((s) => s.iso === slot) : null;
  const activeDayInfo = days.find((d) => d.index === activeDay);
  // a date picked from the field can be far down the strip: bring its chip into view
  const stripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chip = stripRef.current?.querySelector<HTMLElement>(`[data-day="${activeDay}"]`);
    chip?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [activeDay]);
  const dayReason: DayReason = activeDayInfo?.closed ? "closed" : (reasonsByService?.[serviceId]?.[activeDay] ?? (daySlots.length ? "open" : "full"));
  // the grid can be empty on an open day only when the chosen stylist is busy in every time left
  const staffBlocksDay = dayReason === "open" && daySlots.length === 0 && Boolean(staffId);
  // the date the field shows, in the language of the screen: the browser's own field printed
  // 12/29/2026 in month/day order on an Arabic page, so the day, the month and the year are
  // written here the way the rest of the app writes a date
  const dateLabel = activeDayInfo
    ? new Date(`${activeDayInfo.month}-${activeDayInfo.dayNum.padStart(2, "0")}T12:00:00Z`).toLocaleDateString(
        locale === "en" ? "en-GB" : "ar-EG-u-nu-latn",
        { day: "numeric", month: "long", year: "numeric" },
      )
    : "";
  // the button is what she reads; the field behind it is what opens the phone's own picker
  const dateRef = useRef<HTMLInputElement>(null);
  const openDatePicker = () => {
    const el = dateRef.current;
    if (!el) return;
    // showPicker needs the tap that got us here, and a browser without it still opens on click
    if (typeof el.showPicker === "function") {
      try {
        el.showPicker();
        return;
      } catch {
        /* falls through to the click */
      }
    }
    el.focus();
    el.click();
  };
  const jumpToDate = (iso: string) => {
    const dayNum = Number(iso.slice(8, 10));
    const month = iso.slice(0, 7);
    const hit = days.find((d) => d.month === month && d.dayNum === String(dayNum));
    if (hit) {
      setDay(hit.index);
      setSlot(null);
    }
  };
  const accent = sage ? "text-sagedeep" : "text-rosedeep";

  // A salon with nothing on offer cannot be booked, and that is a different answer from "every
  // day is full": say it once, instead of drawing a month of days that can only ever be empty.
  if (!services.length) {
    return (
      <div className="px-[22px] pt-4">
        <div className="rounded-2xl bg-card p-4 text-center shadow-soft">
          <div className="text-[14px] font-bold text-ink">
            <T ar="الصالون مش بياخد حجوزات دلوقتي" />
          </div>
          <p className="mt-1 text-[13px] leading-relaxed font-semibold text-muted">
            <T ar="مفيش خدمات متاحة للحجز عليه دلوقتي — جربي تاني بعد شوية أو كلمي الصالون" />
          </p>
        </div>
      </div>
    );
  }

  return (
    <form action={createBooking} className="pb-4">
      <input type="hidden" name="salonId" value={salonId} />
      <input type="hidden" name="serviceId" value={serviceId} />
      <input type="hidden" name="startsAt" value={slot ?? ""} />
      <input type="hidden" name="staffId" value={staffId ?? ""} />

      {serviceGone && !serviceId ? (
        <div role="alert" className="mx-[22px] mt-3 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger">
          <T ar="الخدمة اللي اخترتيها مابقاش متاحة — اختاري خدمة من اللي تحت، والسعر والمدة والمواعيد بيتحسبوا من الخدمة الجديدة" />
        </div>
      ) : null}

      <div className="flex items-baseline justify-between px-[22px] pt-4">
        <h3 className="text-[13px] font-bold"><T ar="اختاري الخدمة" /></h3>
        <span className="text-[13px] font-bold text-muted"><T ar="الأسعار شاملة" /></span>
      </div>
      <div className="mt-2 space-y-1.5 px-[22px]">
        {services.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setServiceId(s.id)}
            className={`flex w-full items-center justify-between rounded-2xl border px-3 py-2.5 text-right ${
              s.id === serviceId ? (sage ? "border-sage bg-sagesoft" : "border-rose bg-blush2") : "border-line bg-card"
            }`}
          >
            <div className="min-w-0">
              <div className="text-[13px] font-bold">{s.name}</div>
              <div className="mt-0.5 text-[13px] font-semibold text-muted">
                <span className="num">{s.durationMin}</span> <T ar="دقيقة" /> {s.note ? ` · ${s.note}` : ""}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <b className="num text-[13px] font-extrabold text-rosedeep"><Price p={s.price} currency={currency as any} /></b>
              <span className={`flex h-4 w-4 items-center justify-center rounded-full border ${s.id === serviceId ? (sage ? "border-sage bg-sage text-rosefg" : "border-rose bg-rose text-rosefg") : "border-[#DCC6CA]"}`}>
                {s.id === serviceId ? <IconCheck size={10} /> : null}
              </span>
            </div>
          </button>
        ))}
      </div>

      {staff.length > 1 ? (
        <>
          <div className="flex items-baseline justify-between px-[22px] pt-4">
            <h3 className="text-[13px] font-bold"><T ar="اختاري الكوافيرة" /></h3>
            <span className="text-[13px] font-bold text-muted"><T ar="اختياري" /></span>
          </div>
          <div className="mt-2 flex gap-2 overflow-x-auto px-[22px] pb-1">
            <button
              type="button"
              onClick={() => {
                setStaffId(null);
                setSlot(null);
              }}
              className={`w-[72px] shrink-0 rounded-2xl border px-1 py-2 ${staffId === null ? (sage ? "border-sage bg-sagesoft" : "border-rose bg-blush2") : "border-line bg-card"}`}
            >
              <span className={`mx-auto flex h-[54px] w-[54px] items-center justify-center rounded-full ${sage ? "bg-sagesoft text-sagedeep" : "bg-blush text-rosedeep"}`}>
                <IconUsers size={22} />
              </span>
              <span className="mt-1 block text-center text-[13px] leading-tight font-bold"><T ar="أي كوافيرة متاحة" /></span>
            </button>
            {staff.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  setStaffId(st.id);
                  setSlot(null);
                }}
                className={`w-[72px] shrink-0 rounded-2xl border px-1 py-2 ${staffId === st.id ? (sage ? "border-sage bg-sagesoft" : "border-rose bg-blush2") : "border-line bg-card"}`}
              >
                {/* her own portrait, or her initial in its place: a stock face under her name
                    reads as her, which is worse than no picture at all */}
                <Avatar url={st.photo} name={st.name} size={54} ring={false} className="mx-auto" />
                <span className="mt-1 block line-clamp-2 text-center text-[13px] leading-tight font-bold">{st.name}</span>
                <span className="block truncate text-center text-[13px] font-semibold text-muted"><T ar={st.title} /></span>
              </button>
            ))}
          </div>
        </>
      ) : null}

      {days.length === 0 ? (
        // the salon is shut for every day in the window: no chips, and no slot grid behind them
        <div className="mx-[22px] mt-4 rounded-2xl bg-card p-4 text-center text-[13px] font-semibold text-muted shadow-soft">
          <T ar="الصالون مقفول الأيام الجاية — جربي تاني بعدين أو كلمي الصالون" />
        </div>
      ) : (
        <>
        <div className="flex items-baseline justify-between px-[22px] pt-4">
          <h3 className="text-[13px] font-bold"><T ar="اختاري اليوم" /></h3>
          <div className="flex items-center gap-1.5">
            {/* any date in the salon's window, not only the week in front of her */}
            <button
              type="button"
              onClick={openDatePicker}
              aria-label={t("اختاري تاريخ تاني")}
              className="flex h-7 items-center gap-1 rounded-lg border border-line bg-card px-2 text-[12px] font-bold text-ink"
            >
              <IconCalendar size={12} className={accent} />
              <span className="num">{dateLabel}</span>
            </button>
            <input
              ref={dateRef}
              type="date"
              tabIndex={-1}
              aria-hidden="true"
              value={activeDayInfo ? `${activeDayInfo.month}-${activeDayInfo.dayNum.padStart(2, "0")}` : undefined}
              min={todayIso}
              max={days.length ? `${days[days.length - 1].month}-${days[days.length - 1].dayNum.padStart(2, "0")}` : undefined}
              onChange={(e) => e.target.value && jumpToDate(e.target.value)}
              className="sr-only"
            />
          </div>
        </div>
        <div ref={stripRef} className="mt-2 flex gap-1.5 overflow-x-auto px-[22px] pb-1">
          {days.map((d) => (
            <button
              key={d.index}
              data-day={d.index}
              type="button"
              onClick={() => {
                setDay(d.index);
                setSlot(null);
              }}
              className={`flex h-[58px] w-[52px] shrink-0 flex-col items-center justify-center rounded-xl border ${
                activeDay === d.index ? "border-ink bg-sel text-selfg" : d.closed ? "border-line bg-card/50 text-muted/60" : "border-line bg-card text-soft"
              }`}
            >
              <span className="text-[13px] font-bold">{locale === "en" ? d.weekday.slice(0, 3) : d.weekday}</span>
              <span className="num font-kufi text-[15px] font-bold">{d.dayNum}</span>
              {d.closed ? <span className="text-[9px] font-bold leading-none"><T ar="مقفول" /></span> : null}
            </button>
          ))}
        </div>

        <div className="flex items-baseline justify-between px-[22px] pt-4">
          <h3 className="text-[13px] font-bold"><T ar="اختاري الميعاد" /></h3>
          <span className="num text-[13px] font-bold text-muted" title={timezone}>
            {serviceId ? (
              <>
                {daySlots.length} <T ar="مواعيد فاضية" />
              </>
            ) : (
              <T ar="اختاري الخدمة الأول" />
            )}
            {tzLabel ? <span className="mr-1"> · <T ar="بتوقيت" /> {tzLabel}</span> : null}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5 px-[22px]">
          {daySlots.map((s) => (
            <button
              key={s.iso}
              type="button"
              onClick={() => setSlot(s.iso)}
              className={`flex h-[38px] items-center justify-center rounded-xl border text-[13px] font-bold ${
                slot === s.iso ? "border-ink bg-sel text-selfg" : "border-line bg-card text-ink"
              }`}
            >
              {s.label}
            </button>
          ))}
          {daySlots.length === 0 ? (
            <div className="col-span-3 rounded-xl bg-blush/60 px-3 py-2.5 text-center text-[13px] font-semibold leading-relaxed text-ink2">
              {!serviceId ? (
                <T ar="اختاري خدمة الأول عشان نشوف المواعيد الفاضية" />
              ) : staffBlocksDay ? (
                <T ar="الكوافيرة دي مش فاضية في اليوم ده — جربي «أي كوافيرة» أو يوم تاني" />
              ) : dayReason === "closed" ? (
                <T ar="الصالون مقفول اليوم ده — مفيش مواعيد عمل مسجلة عليه" />
              ) : dayReason === "past" ? (
                <T ar="مواعيد النهاردة خلصت — اختاري يوم تاني" />
              ) : (
                <T ar="اليوم ده مكتمل — كل المواعيد محجوزة، جربي يوم تاني" />
              )}
            </div>
          ) : null}
        </div>
        </>
      )}

      {individual ? (
        <div className="mx-[22px] mt-4 rounded-2xl bg-card p-3 shadow-soft">
          <div className="flex items-center gap-1.5">
            <h3 className="text-[13px] font-bold"><T ar="عنوانك" /></h3>
            <span className="rounded-full bg-blush px-2 py-0.5 text-[13px] font-extrabold text-rosedeep">
              <T ar="بتيجي لك البيت" />
            </span>
          </div>
          <p className="mt-1 text-[13px] font-semibold text-muted">
            <T ar="الكوافيرة بتيجي عندك — العنوان بيتبعتلها مع الحجز. مدة الوصول حوالي" />
            <span className="num"> {travelMin ?? 30} </span>
            <T ar="دقيقة" />
          </p>
          <div className="mt-2">
            <LocationPicker
              label={t("حددي مكانك على الخريطة")}
              hint={
                defaultAddress
                  ? `${t("دوسي على الخريطة أو اسحبي الدبوس")} · ${t("منطقتك")}: ${t(defaultAddress)}`
                  : t("دوسي على الخريطة أو اسحبي الدبوس أو استخدمي موقعك الحالي")
              }
              initialAddress=""
            />
          </div>
          <input
            name="addressNote"
            placeholder="علامة مميزة أو رقم الموبايل للتواصل (اختياري)"
            className="mt-1.5 h-[38px] w-full rounded-xl border border-line bg-card px-3 text-[13px] font-semibold outline-none focus:border-rose"
          />
        </div>
      ) : null}

      <div className="mx-[22px] mt-4 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center justify-between text-[13px]">
          <span className="font-semibold text-muted"><T ar="الخدمة" /></span>
          <span className="font-bold">{service ? service.name : <T ar="لسه مختارتيش" />}</span>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[13px]">
          <span className="font-semibold text-muted"><T ar="الميعاد" /></span>
          <span className="num font-bold">
            {chosen ? `${days.find((d) => d.index === activeDay)?.weekday} · ${chosen.label}${tzLabel ? ` · ${locale === "en" ? "salon time" : "بتوقيت"} ${tzLabel}` : ""}` : <T ar="لسه مختارتيش" />}
          </span>
        </div>
        {staff.length > 1 ? (
          <div className="mt-1.5 flex items-center justify-between text-[13px]">
            <span className="font-semibold text-muted"><T ar="الكوافيرة" /></span>
            {/* the summary names her, so it shows her face too: the same portrait the
                picker offered, not a name on its own */}
            <span className="flex items-center gap-1.5 font-bold">
              {picked ? <Avatar url={picked.photo} name={picked.name} size={22} ring={false} /> : null}
              {picked ? picked.name : <T ar="أي كوافيرة متاحة" />}
            </span>
          </div>
        ) : null}
        <div className="mt-1.5 flex items-center justify-between text-[13px]">
          <span className="font-semibold text-muted"><T ar="الدفع" /></span>
          <span className="font-bold">{individual ? <T ar="في البيت · كاش أو كارت" /> : <T ar="في الصالون · كاش أو كارت" />}</span>
        </div>
        {instapayUrl ? (
          <div className="mt-2 rounded-xl bg-blush p-2.5">
            <a
              href={instapayUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="ادفعي بإنستا باي · Pay with InstaPay"
              className="flex h-[46px] items-center justify-center rounded-lg bg-white px-4 shadow-[0_6px_14px_-8px_rgba(58,24,32,.45)]"
            >
              {/* InstaPay's own logo, from instapay.eg, used as the button itself */}
              <Image src="/instapay.png" alt="InstaPay" width={340} height={57} className="h-[22px] w-auto" />
            </a>
            <div className="mt-1.5 text-center text-[12px] font-semibold leading-snug text-muted">
              {individual ? (
                <T ar="الدفع بيتم على إنستا باي بره التطبيق. الحجز بيتسجل «الدفع في البيت» لحد ما الكوافيرة تأكد إن الفلوس وصلتها." />
              ) : (
                <T ar="الدفع بيتم على إنستا باي بره التطبيق. الحجز بيتسجل «الدفع في الصالون» لحد ما الصالون تأكد إن الفلوس وصلتها." />
              )}
            </div>
          </div>
        ) : null}
        <div className="mt-2 flex items-center justify-between border-t border-line pt-2">
          <span className="text-[13px] font-bold"><T ar="الإجمالي" /></span>
          <b className="num text-[14px] font-extrabold text-rosedeep">
            {service ? <Price p={service.price} currency={currency as any} /> : <T ar="لسه مختارتيش" />}
          </b>
        </div>
      </div>

      <div className="sticky bottom-[calc(74px+env(safe-area-inset-bottom))] z-[600] mt-4 border-t border-line bg-card p-3 shadow-[0_-8px_20px_-16px_rgba(58,34,41,.5)]">
        <PendingButton
          disabled={!slot}
          className={`flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl font-kufi text-[14px] font-bold text-white disabled:opacity-40 ${sage ? "grad-sage" : "grad-rose"}`}
        >
          <IconCheck size={17} /> <T ar="تأكيد الحجز" /> </PendingButton>
        {/* a disabled button has to say why it is disabled, or it reads as broken */}
        {!slot ? (
          <div role="status" className="mt-1.5 text-center text-[13px] font-bold text-danger">
            {/* one line, in the language of the screen: the English copy is in the dictionary */}
            {!serviceId ? <T ar="اختاري خدمة الأول — الزرار شغال بعدها" /> : <T ar="اختاري يوم وميعاد الأول — الزرار شغال بعدها" />}
          </div>
        ) : (
          <div className={`mt-1.5 text-center text-[13px] font-semibold text-muted`}>
            {individual ? <T ar="الحجز يتأكد بعد رد الكوافيرة · هيوصلك إشعار في التطبيق" /> : <T ar="الحجز يتأكد بعد رد الصالون · هيوصلك إشعار في التطبيق" />}
          </div>
        )}
      </div>
    </form>
  );
}
