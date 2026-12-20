import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/session";
import { ownerLists, ownerSalon, ownerStats } from "@/lib/queries";
import { Pill } from "@/components/ui";
import { IconCalendar, IconCash, IconCard, IconWhatsApp, IconCheck, IconStore, IconChevron, IconClock } from "@/components/icons";
import { formatEGP, formatEGPIn } from "@/lib/money";
import { db } from "@/lib/db";
import { clock, longDate, shortDate, daysBetween, ago, agoIn, clockIn, longDateIn, shortDateIn } from "@/lib/format";
import { cancelBookingBySalon, confirmBooking, declineBooking, markAttended, markNoShow } from "@/lib/owner-actions";
import { waLink } from "@/lib/whatsapp";
import { T } from "@/components/t";
import { getMoney, pct } from "@/lib/money-settings";
import { Avatar } from "@/components/avatar";
import { LocaleSwitch } from "@/components/locale-switch";
import { getLocale } from "@/lib/locale";
import { translate } from "@/lib/i18n";
import { Clock, LongDate, Price, ShortDate } from "@/components/l10n";
import { PendingButton } from "@/components/pending-button";
import { NotificationBell } from "@/components/notification-bell";
import { PushPrompt } from "@/components/push-prompt";
import { subState } from "@/lib/subscription";
import { periodLabel, periodOf, salonStatement } from "@/lib/money-ledger";
import { hasPushSubscription, unreadCount } from "@/lib/notifications";

const STATUS: Record<string, { l: string; tone: "amber" | "green" | "grey" | "red" }> = {
  PENDING: { l: "بانتظار الرد", tone: "amber" },
  CONFIRMED: { l: "مؤكد", tone: "green" },
  COMPLETED: { l: "خلصت", tone: "grey" },
  DECLINED: { l: "اتاعتذر", tone: "red" },
  CANCELLED: { l: "ملغي", tone: "grey" },
  NO_SHOW: { l: "مجتش", tone: "red" },
  UNRESOLVED: { l: "من غير تأكيد", tone: "grey" },
};

type Tab = "today" | "upcoming" | "done";

export default async function OwnerHome({
  searchParams,
}: {
  searchParams: Promise<{ tab?: Tab; done?: string; error?: string }>;
}) {
  const locale = await getLocale();
  const t = (ar: string) => translate(locale, ar);
  const user = await requireOwner();
  const salon = await ownerSalon(user.id);
  if (!salon) redirect("/welcome");
  const sp = await searchParams;
  const tab: Tab = sp.tab === "upcoming" || sp.tab === "done" ? sp.tab : "today";

  const tz = salon.timezone;
  // one round: the stats, the lists and the two shop counts together
  const [stats, lists, shopProducts, shopOrders, monthStatement] = await Promise.all([
    ownerStats(salon.id, tz),
    ownerLists(salon.id, tz),
    db.product.count({ where: { salonId: salon.id } }),
    db.order.count({ where: { salonId: salon.id, status: { in: ["PENDING", "CONFIRMED", "READY"] } } }),
    // the same pass the statement screen reads: one figure on this screen and one on that
    // screen must never be two different numbers
    salonStatement(salon.id, periodOf()),
  ]);
  const { today, tomorrow, upcoming, pendingLater, done, missed, now } = lists;

  const pendingList = today.filter((b) => b.status === "PENDING" && b.startsAt > now);
  // a request for tomorrow or later still needs an answer today
  const laterPending = [...tomorrow.filter((b) => b.status === "PENDING"), ...pendingLater];
  const active = today.filter((b) => b.status === "CONFIRMED" && b.startsAt > now);
  // one filter behind both numbers in the header: confirmed, still to come, nothing collected
  // yet. A finished or paid booking is not "متوقع" any more, so a done day reads 0 · 0.
  const stillDue = today.filter((b) => b.status === "CONFIRMED" && !b.payment);
  const expected = stillDue.reduce((a, b) => a + b.price, 0);
  const renewDays = salon.subscription ? daysBetween(new Date(), salon.subscription.renewsAt) : 0;
  const money = await getMoney();
  const subStateNow = subState(salon.subscription, money.trialDays);
  const [unread, pushOn] = await Promise.all([unreadCount(user.id), hasPushSubscription(user.id)]);

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "today", label: "النهاردة", count: today.length },
    { key: "upcoming", label: "جاي", count: upcoming.length },
    { key: "done", label: "خلص", count: done.length },
  ];

  const upcomingByDay = upcoming.reduce<Record<string, typeof upcoming>>((acc, b) => {
    const k = b.startsAt.toISOString().slice(0, 10);
    (acc[k] ??= []).push(b);
    return acc;
  }, {});

  return (
    <>
      <div className="px-[22px] pt-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rosesoft to-rosedeep font-kufi text-[17px] font-bold text-white">
            {salon.logoLetter}
          </div>
          <div className="min-w-0">
            <h1 className="font-kufi text-[16px] font-bold leading-tight"><T ar="لوحة" /> {" "}{salon.name.replace("صالون ", "")}</h1>
            <div className="text-[13px] font-semibold text-muted">
              {salon.district} · {salon.type === "INDIVIDUAL" ? <T ar="كوافيرة مستقلة" /> : salon.type === "SPA" ? <T ar="سبا" /> : <T ar="صالون" />}
            </div>
          </div>
        </div>
        {/* the actions sit on their own row: five things on one line squeezed the name block
            until a long dashboard title wrapped to three lines */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Link href="/owner/hours" className="rounded-xl bg-card px-2 py-1.5 text-[13px] font-extrabold text-soft shadow-soft">
            <T ar="المواعيد" />
          </Link>
          <Link href="/owner/new-booking" className="rounded-xl bg-card px-2 py-1.5 text-[13px] font-extrabold text-rosedeep shadow-soft">
            <T ar="حجز يدوي" />
          </Link>
          <Link href="/owner/subscription" className="rounded-xl bg-card px-2 py-1.5 text-[13px] font-extrabold text-rosedeep shadow-soft">
            {salon.isSuspended ? <T ar="موقوف" /> : subStateNow === "NONE" ? <T ar="من غير اشتراك" /> : subStateNow === "TRIAL" ? <T ar="تجربة" /> : subStateNow === "LATE" ? <T ar="الاشتراك متأخر" /> : <T ar={salon.subscription?.plan ?? "نشط"} />}
          </Link>
          <div className="ms-auto flex items-center gap-1.5">
            <LocaleSwitch locale={locale} back="/owner" />
            <NotificationBell count={unread} compact />
          </div>
        </div>

        <PushPrompt
          publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""}
          subscribed={pushOn}
          compact
          audience={salon.type === "INDIVIDUAL" ? "stylist" : "owner"}
        />

        {salon.isSuspended ? (
          <div className="mt-3 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"> <T ar="الصالون موقوف مؤقتاً من إدارة المنصة — مش بيظهر في البحث ومش بياخد حجوزات جديدة" /> </div>
        ) : null}
        {sp.done === "confirmed" ? <div className="mt-3 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok"><T ar="تم تأكيد الحجز ✓" /></div> : null}
        {sp.done === "declined" ? <div className="mt-3 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="تم الاعتذار عن الحجز" /></div> : null}
        {sp.done === "attended" ? <div className="mt-3 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok"><T ar="تم تسجيل الحضور ✓ — لسه تقدرى تسجلي الدفع" /></div> : null}
        {sp.error === "state" ? (
          <div className="mt-3 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger"><T ar="الحجز ده اتغير من ساعة ما الشاشة دي اتفتحت — محدش اتغير فيه حاجة. حدّثي الصفحة وشوفيه في حالته الحالية." /></div>
        ) : null}
        {sp.error === "early" ? (
          <div className="mt-3 rounded-xl bg-neutralsoft p-2.5 text-[13px] font-bold text-soft"><T ar="الحجز ده وقته لسه مجاش — مينفعش تسجلي حضور قبل ميعاده" /></div>
        ) : null}
        {sp.done === "noshow" ? <div className="mt-3 rounded-xl bg-neutralsoft p-2.5 text-[13px] font-bold text-soft"><T ar="تم تسجيل إنها مجتش" /></div> : null}
        {sp.done === "manual" ? <div className="mt-3 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok"><T ar="الحجز اتسجل ✓ — العميلة هتلاقيه في حجوزاتها" /></div> : null}

        <div className="mt-3 grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-card p-2.5 text-center shadow-soft">
            <div className="num font-kufi text-[14px] font-bold text-ink">{stats.monthCount}</div>
            <div className="mt-0.5 text-[13px] font-semibold text-muted"><T ar="حجز الشهر ده" /></div>
          </div>
          {/* the money figure is the one that needs explaining, so it opens the statement */}
          <Link href="/owner/statement" className="rounded-2xl bg-card p-2.5 text-center shadow-soft">
            <div data-testid="owner-revenue" className="num font-kufi text-[14px] font-bold text-ink"><Price p={stats.monthRevenue} /></div>
            <div className="mt-0.5 text-[13px] font-semibold text-muted"><T ar="إيرادات الشهر" /></div>
          </Link>
          <div className="rounded-2xl bg-card p-2.5 text-center shadow-soft">
            <div className="num font-kufi text-[14px] font-bold text-ink">{salon.reviewCount > 0 ? salon.rating.toFixed(1) : "—"}</div>
            <div className="mt-0.5 text-[13px] font-semibold text-muted"><T ar="تقييمك" /></div>
          </div>
        </div>

        {/* every figure on this screen in one place, and the way into the full statement:
            without this the owner has a number and no way to see what it is made of */}
        {monthStatement ? (
          <Link href="/owner/statement" className="mt-2 block rounded-2xl bg-card p-3 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <div className="text-[13px] font-extrabold text-ink">
                <T ar="كشف حساب" /> <span className="num">{periodLabel(monthStatement.period, locale)}</span>
              </div>
              <span
                className={`num shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                  monthStatement.net > 0 ? "bg-oksoft text-ok" : monthStatement.net === 0 ? "bg-neutralsoft text-muted" : "bg-dangersoft text-danger"
                }`}
              >
                {monthStatement.net > 0 ? <T ar="مستحق لك" /> : monthStatement.net === 0 ? <T ar="الحساب متساوي" /> : <T ar="مستحق عليك" />}{" "}
                <Price p={Math.abs(monthStatement.net)} />
              </span>
            </div>
            <div className="num mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] font-semibold text-muted">
              <span><T ar="في إيدك" /> <Price p={monthStatement.collected.total} /></span>
              <span>·</span>
              <span><T ar="عند المنصة" /> <Price p={monthStatement.held.total} /></span>
              <span>·</span>
              <span><T ar="عليك" /> <Price p={monthStatement.owed.total} /></span>
            </div>
            <div className="mt-1.5 flex items-center justify-between border-t border-line pt-1.5">
              <span className="text-[12px] font-bold text-rosedeep"><T ar="افتحي كشف الحساب كامل" /></span>
              <IconChevron size={12} className="text-muted" />
            </div>
          </Link>
        ) : null}

        <div className="mt-3 flex gap-1.5 rounded-2xl bg-card p-1 shadow-soft">
          {tabs.map((t) => (
            <Link
              key={t.key}
              href={`/owner?tab=${t.key}`}
              className={`flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl text-[13px] font-bold ${
                tab === t.key ? "bg-sel text-selfg" : "text-soft"
              }`}
            >
              <T ar={t.label} />
              <span className={`num rounded-md px-1 text-[13px] ${tab === t.key ? "bg-white/20" : "bg-blush"}`}>{t.count}</span>
            </Link>
          ))}
        </div>
      </div>

      {tab === "today" ? (
        <>
          {pendingList.map((b) => (
            <div key={b.id} className="mx-[22px] mt-3 rounded-2xl border border-[#F3DCC4] bg-ambersoft p-3">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-extrabold text-warn"><T ar="طلب حجز جديد" /></span>
                <span className="text-[13px] font-semibold text-muted"><T ar="وصل" /> {agoIn(b.createdAt, locale)}</span>
              </div>
              <div className="mt-2 flex items-center gap-2.5">
                <Avatar url={b.customer.avatarUrl} name={b.customer.name} size={36} ring={false} />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] leading-tight font-bold">{b.customer.name}</div>
                  <div className="num text-[13px] leading-tight font-semibold text-muted">
                    {b.service.name} · {b.durationMin} <T ar="دقيقة ·" /><Clock at={b.startsAt} tz={tz} />
                  </div>
                  {b.address ? (
                    <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[13px] leading-tight font-extrabold text-rosedeep">
                      <T ar="بيتي ·" /> {b.address}
                    </div>
                  ) : null}
                </div>
                <b className="num text-[13px] font-extrabold text-rosedeep"><Price p={b.price} /></b>
              </div>
              <div className="mt-2 flex gap-2">
                <form action={confirmBooking} className="flex-1">
                  <input type="hidden" name="id" value={b.id} />
                  <PendingButton className="grad-rose flex h-9 w-full items-center justify-center gap-1.5 rounded-xl text-[13px] font-bold text-white">
                    <IconCheck size={12} /> <T ar="أكدي الحجز" /> </PendingButton>
                </form>
                <form action={declineBooking} className="flex-1">
                  <input type="hidden" name="id" value={b.id} />
                  <PendingButton className="h-9 w-full rounded-xl border border-line bg-card text-[13px] font-bold text-soft"><T ar="اعتذري" /></PendingButton>
                </form>
                <a
                  href={waLink(b.customer.phone, `${t("أهلاً")} ${b.customer.name}، ${t("بخصوص حجز")} ${b.service.name} ${t("يوم")} ${longDateIn(b.startsAt, locale, tz)} ${t("الساعة")} ${clockIn(b.startsAt, locale, tz)}`)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex tap44 h-9 w-9 items-center justify-center rounded-xl bg-wa text-white"
                >
                  <IconWhatsApp size={14} />
                </a>
              </div>
            </div>
          ))}

          <div className="mt-3 flex items-baseline justify-between px-[22px]">
            <h2 className="text-[13.5px] font-bold"><T ar="حجوزات النهاردة" /></h2>
            <span className="num text-[13px] font-bold text-muted">
              <LongDate at={now} /> · {stillDue.length} <T ar="مؤكدة ·" /><Price p={expected} /> متوقع
            </span>
          </div>

          {laterPending.length ? (
            <>
              <div className="mt-4 flex items-baseline justify-between px-[22px]">
                <h3 className="text-[13px] font-bold text-warn"><T ar="طلبات مستنية التأكيد" /></h3>
                <span className="num text-[13px] font-bold text-muted">{laterPending.length} <T ar="طلب" /></span>
              </div>
              <div className="mt-2 space-y-1.5 px-[22px]">
                {laterPending.map((b) => (
                  <div key={b.id} className="rounded-2xl border border-[#EFE2C6] bg-ambersoft p-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-[52px] shrink-0 text-center">
                        <div className="text-[13px] font-bold text-muted"><ShortDate at={b.startsAt} tz={tz} /></div>
                        <div className="font-kufi text-[13px] font-bold"><Clock at={b.startsAt} tz={tz} /></div>
                      </div>
                      <Link href={`/owner/bookings/${b.id}`} className="min-w-0 flex-1">
                        <div className="text-[13px] leading-tight font-bold">{b.customer.name}</div>
                        <div className="num text-[13px] leading-tight font-semibold text-muted">
                          {b.service.name} · {b.durationMin} <T ar="دقيقة" /></div>
                        {b.address ? (
                          <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[13px] leading-tight font-extrabold text-rosedeep">
                            <T ar="بيتي ·" /> {b.address}
                          </div>
                        ) : null}
                      </Link>
                      <div className="num shrink-0 text-[13px] font-extrabold"><Price p={b.price} /></div>
                    </div>
                    <div className="mt-1.5 flex gap-1.5">
                      <form action={confirmBooking} className="flex-1">
                        <input type="hidden" name="id" value={b.id} />
                        <PendingButton className="h-7 w-full rounded-md bg-ok text-[13px] font-bold text-white"><T ar="أكدي الحجز" /></PendingButton>
                      </form>
                      <form action={declineBooking} className="flex-1">
                        <input type="hidden" name="id" value={b.id} />
                        <PendingButton className="h-7 w-full rounded-md bg-card text-[13px] font-bold text-soft"><T ar="اعتذري" /></PendingButton>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : null}

          <div className="mt-2 space-y-1.5 px-[22px]">
            {[...active, ...today.filter((b) => b.status === "COMPLETED")].map((b) => (
              <div key={b.id} className="rounded-2xl bg-card p-2.5 shadow-soft">
                <div className="flex items-center gap-2.5">
                  <div className="w-[52px] shrink-0 text-center">
                    <div className="font-kufi text-[13px] font-bold"><Clock at={b.startsAt} tz={tz} /></div>
                  </div>
                  <div className="h-9 w-[1px] bg-line" />
                  <Link href={`/owner/bookings/${b.id}`} className="min-w-0 flex-1">
                    <div className="text-[13px] leading-tight font-bold">{b.customer.name}</div>
                    <div className="num text-[13px] leading-tight font-semibold text-muted">
                      {b.service.name} · {b.durationMin} <T ar="دقيقة" />
                      {b.source === "salon" ? <span className="whitespace-nowrap font-extrabold text-rosedeep"> · <T ar="من الصالون" /></span> : null}
                    </div>
                    {b.address ? (
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[13px] leading-tight font-extrabold text-rosedeep">
                        <T ar="بيتي ·" /> {b.address}
                      </div>
                    ) : null}
                  </Link>
                  <div className="shrink-0 text-left">
                    <div className="num text-[13px] font-extrabold"><Price p={b.price} /></div>
                    {b.payment ? (
                      <span className="flex items-center justify-end gap-1 text-[13px] font-bold text-ok">
                        {b.payment.method === "CASH" ? <IconCash size={9} /> : <IconCard size={9} />} <T ar="مدفوع" /> {b.payment.method === "CASH" ? "كاش" : "كارت"}
                      </span>
                    ) : (
                      <span className="text-[13px] font-bold text-warn"><T ar="لسه متدفعش" /></span>
                    )}
                  </div>
                </div>
                {b.status === "CONFIRMED" ? (
                  <div className="mt-1.5 flex gap-1.5">
                    {b.startsAt <= now ? (
                      <>
                        <form action={markAttended} className="flex-1">
                          <input type="hidden" name="id" value={b.id} />
                          <PendingButton className="h-7 w-full rounded-md bg-oksoft text-[13px] font-bold text-ok"><T ar="حضرت" /></PendingButton>
                        </form>
                        <form action={markNoShow} className="flex-1">
                          <input type="hidden" name="id" value={b.id} />
                          <PendingButton className="h-7 w-full rounded-md bg-neutralsoft text-[13px] font-bold text-soft"><T ar="مجتش" /></PendingButton>
                        </form>
                      </>
                    ) : (
                      <div className="flex flex-1 items-center gap-1.5">
                        <span className="flex h-7 flex-1 items-center justify-center rounded-md bg-sheets text-[13px] font-bold text-muted"> <T ar="لسه ميعادها مجاش" /> </span>
                        <details className="shrink-0">
                          <summary className="flex h-7 cursor-pointer items-center rounded-md bg-dangersoft px-2 text-[13px] font-bold text-danger"><T ar="إلغاء" /></summary>
                          <form action={cancelBookingBySalon} className="mt-1.5 w-[210px] rounded-xl border border-line bg-card p-2">
                            <input type="hidden" name="id" value={b.id} />
                            <select name="reason" className="h-8 w-full rounded-lg border border-line bg-card2 px-1.5 text-[13px] font-semibold">
                              <option value="ظرف طارئ عند الصالون">ظرف طارئ عند الصالون</option>
                              <option value="الكوافيرة مش متاحة">الكوافيرة مش متاحة</option>
                              <option value="الصالون قافل اليوم">الصالون قافل اليوم</option>
                              <option value="حاجة في العنوان أو الميعاد">حاجة في العنوان أو الميعاد</option>
                            </select>
                            <PendingButton className="mt-1.5 h-8 w-full rounded-lg bg-dangersoft text-[13px] font-bold text-danger">
                              <T ar="اعتذري وأبلغي العميلة" />
                            </PendingButton>
                          </form>
                        </details>
                      </div>
                    )}
                    {b.startsAt <= now ? (
                      <Link
                        href={`/owner/customers/${b.customerId}/pay?booking=${b.id}`}
                        className="flex h-7 flex-1 items-center justify-center rounded-md bg-blush text-[13px] font-bold text-ink2"
                      > <T ar="تسجيل دفع" /> </Link>
                    ) : (
                      <span className="flex h-7 flex-1 items-center justify-center rounded-md bg-sheets text-[13px] font-bold text-muted"> <T ar="الدفع من وقت الميعاد" /> </span>
                    )}
                  </div>
                ) : (
                  <div className="mt-1.5 text-[13px] font-bold text-muted"><T ar="تم تسجيل الحضور" /></div>
                )}
              </div>
            ))}
            {today.length === 0 ? <div className="rounded-2xl bg-card p-4 text-center text-[13px] font-semibold text-muted"><T ar="مفيش حجوزات النهاردة" /></div> : null}
          </div>

          {missed.length ? (
            <>
              <div className="mt-4 flex items-baseline justify-between px-[22px]">
                <h3 className="text-[13px] font-bold text-danger"><T ar="فات ميعادها" /></h3>
                <span className="num text-[13px] font-bold text-muted">{missed.length} <T ar="طلب" /></span>
              </div>
              <div className="mt-2 space-y-1.5 px-[22px]">
                {missed.map((b) => (
                  <div key={b.id} className="rounded-xl bg-card p-2.5 shadow-soft">
                    <div className="flex items-center gap-2.5">
                      <IconClock size={14} className="shrink-0 text-danger" />
                      <Link href={`/owner/bookings/${b.id}`} className="min-w-0 flex-1">
                        <div className="text-[13px] leading-tight font-bold">{b.customer.name}</div>
                        <div className="num text-[13px] leading-tight font-semibold text-muted">
                          {b.service.name} · <ShortDate at={b.startsAt} tz={tz} /> · <Clock at={b.startsAt} tz={tz} />
                          {b.address ? <span className="block text-[13px] leading-tight font-extrabold text-rosedeep"><T ar="بيتي ·" /> {b.address}</span> : null}
                        </div>
                      </Link>
                      <span className="rounded-md bg-dangersoft px-1.5 py-0.5 text-[13px] font-extrabold text-danger"><T ar="فات" /></span>
                    </div>
                    {/* the answer the visit was waiting for: both of them, side by side. "حضرت"
                        goes straight on to the payment screen, so the stamp and the commission
                        follow from the same tap instead of being remembered later. */}
                    <div className="mt-1.5 flex gap-1.5">
                      <form action={markAttended} className="flex-1">
                        <input type="hidden" name="id" value={b.id} />
                        <PendingButton className="h-8 w-full rounded-md bg-oksoft text-[13px] font-bold text-ok"><T ar="حضرت" /></PendingButton>
                      </form>
                      <form action={markNoShow} className="flex-1">
                        <input type="hidden" name="id" value={b.id} />
                        <PendingButton className="h-8 w-full rounded-md bg-neutralsoft text-[13px] font-bold text-soft"><T ar="مجتش" /></PendingButton>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-1.5 px-[22px] text-[13px] font-semibold leading-relaxed text-muted">
                <T ar="سجلي حضرت أو مجتش — حضرت بتوديكي لتسجيل الدفع. ولو محدش رد خلال ٢٤ ساعة من الميعاد، الحجز بيتقفل لوحده من غير تأكيد: من غير ختم ومن غير عمولة." />
              </div>
            </>
          ) : null}

          <div className="mx-[22px] mt-4 rounded-2xl bg-card p-3 shadow-soft">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-bold"><T ar="بكرة ·" /> {tomorrow.length ? <LongDate at={tomorrow[0].startsAt} tz={tz} /> : "—"}</span>
              <span className="num text-[13px] font-bold text-muted">{tomorrow.length} <T ar="حجوزات ·" /> {formatEGPIn(tomorrow.reduce((a, b) => a + b.price, 0), locale)}</span>
            </div>
            <div className="mt-1.5 space-y-1">
              {tomorrow.map((b) => (
                <Link key={b.id} href={`/owner/bookings/${b.id}`} className="flex items-center justify-between text-[13px]">
                  <span className="num font-bold text-muted"><Clock at={b.startsAt} tz={tz} /></span>
                  <span className="min-w-0 flex-1 truncate px-2 font-semibold">{b.customer.name} · {b.service.name}</span>
                  <span className="num font-extrabold"><Price p={b.price} /></span>
                  <IconChevron size={10} className="ms-1 shrink-0 text-muted" />
                </Link>
              ))}
              {tomorrow.length === 0 ? <div className="text-[13px] font-semibold text-muted"><T ar="مفيش حجوزات بكرة" /></div> : null}
            </div>
          </div>
        </>
      ) : null}

      {tab === "upcoming" ? (
        <div className="mt-3 space-y-3 px-[22px]">
          {Object.keys(upcomingByDay).length === 0 ? (
            <div className="rounded-2xl bg-card p-4 text-center text-[13px] font-semibold text-muted"><T ar="مفيش حجوزات جاية" /></div>
          ) : null}
          {Object.entries(upcomingByDay).map(([day, list]) => (
            <div key={day}>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-[13px] font-bold"><LongDate at={list[0].startsAt} tz={tz} /></span>
                <span className="num text-[13px] font-bold text-muted">{list.length} · {formatEGPIn(list.reduce((a, b) => a + b.price, 0), locale)}</span>
              </div>
              <div className="space-y-1.5">
                {list.map((b) => (
                  <Link key={b.id} href={`/owner/bookings/${b.id}`} className="flex items-center gap-2.5 rounded-xl bg-card p-2.5 shadow-soft">
                    <div className="w-[46px] shrink-0 text-center">
                      <div className="num text-[13px] font-bold leading-tight"><Clock at={b.startsAt} tz={tz} /></div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13px] leading-tight font-bold">{b.customer.name}</div>
                      <div className="num text-[13px] leading-tight font-semibold text-muted">{b.service.name} · {b.durationMin} <T ar="دقيقة" /></div>
                    </div>
                    <div className="shrink-0 text-left">
                      <div className="num text-[13px] font-extrabold"><Price p={b.price} /></div>
                      <Pill tone={STATUS[b.status].tone}><T ar={STATUS[b.status].l} /></Pill>
                    </div>
                    <IconChevron size={11} className="shrink-0 text-muted" />
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {tab === "done" ? (
        <div className="mt-3 space-y-1.5 px-[22px]">
          {done.map((b) => (
            <Link key={b.id} href={`/owner/bookings/${b.id}`} className="flex items-center gap-2.5 rounded-xl bg-card p-2.5 shadow-soft">
              <div className="w-[46px] shrink-0 text-center">
                <div className="text-[13px] font-bold"><ShortDate at={b.startsAt} tz={tz} /></div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] leading-tight font-bold">{b.customer.name}</div>
                <div className="num text-[13px] leading-tight font-semibold text-muted">{b.service.name} · <Clock at={b.startsAt} tz={tz} /></div>
              </div>
              <div className="shrink-0 text-left">
                <div className="num text-[13px] font-extrabold"><Price p={b.price} /></div>
                <Pill tone={STATUS[b.status].tone}><T ar={STATUS[b.status].l} /></Pill>
              </div>
              <IconChevron size={11} className="shrink-0 text-muted" />
            </Link>
          ))}
          {done.length === 0 ? <div className="rounded-2xl bg-card p-4 text-center text-[13px] font-semibold text-muted"><T ar="مفيش حجوزات خلصت لسه" /></div> : null}
        </div>
      ) : null}

      <Link href="/owner/card" className="mx-[22px] mt-3 flex items-center gap-2.5 rounded-2xl bg-card p-3 shadow-soft">
        <span className="flex tap44 h-9 w-9 items-center justify-center rounded-xl bg-blush text-rosedeep"><IconStore size={16} /></span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-bold"><T ar="بطاقتك · الوجه اللي بيشوفه العميل" /></div>
          <div className="text-[13px] font-semibold text-muted">
            {salon.services.filter((s) => s.isActive).length} <T ar="خدمات ظاهرة ·" /> {salon.offers.length} <T ar="عروض" /></div>
        </div>
        <IconChevron size={12} className="text-muted" />
      </Link>

      <Link href="/owner/products" className="mx-[22px] mt-3 flex items-center gap-2.5 rounded-2xl bg-card p-3 shadow-soft">
        <span className="flex tap44 h-9 w-9 items-center justify-center rounded-xl bg-blush text-rosedeep"><IconStore size={16} /></span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-bold"><T ar="متجرك · منتجات وطلبات" /></div>
          <div className="text-[13px] font-semibold text-muted">
            {shopProducts} <T ar="منتج ·" /> {shopOrders} <T ar="طلب شغال" /></div>
        </div>
        <IconChevron size={12} className="text-muted" />
      </Link>

      {salon.type === "INDIVIDUAL" ? (
        <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-bold"><T ar="حسابك" /></span>
            <Pill tone="green"><T ar="من غير اشتراك شهري" /></Pill>
          </div>
          <div className="mt-1.5 text-[13px] font-semibold text-muted">
            <T ar="مفيش رسوم شهرية عليك — العميلة بتدفعلك سعر الخدمة كامل في الآخر." />
          </div>
          <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-blush px-2.5 py-1.5 text-[13px] font-semibold text-soft">
            <IconCalendar size={11} className="text-rosedeep" /> <T ar="عمولة Touch {pct}% على الدفع بالكارت بس، وبتتسجل كبند لوحدها في دفتر المنصة" vars={{ pct: pct(money.commissionSalon) }} />
          </div>
        </div>
      ) : (
      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-bold"><T ar="اشتراكك" /></span>
          <Pill tone={subStateNow === "ACTIVE" || subStateNow === "TRIAL" ? "green" : "amber"}>
            {subStateNow === "TRIAL" ? <T ar="تجربة" /> : subStateNow === "ACTIVE" ? <T ar="نشط" /> : subStateNow === "SUSPENDED" ? <T ar="موقوف" /> : subStateNow === "NONE" ? <T ar="من غير اشتراك" /> : <T ar="متأخر" />}
          </Pill>
        </div>
        <div className="num mt-1.5 text-[13px] font-semibold text-muted">
          {subStateNow === "NONE" ? (
            <T ar="مفيش اشتراك مسجل على الصالون — كلمي الدعم لو ده مش متوقع" />
          ) : subStateNow === "LATE" ? (
            <>
              <T ar="اشتراكك انتهى · التجديد كان" /> {salon.subscription ? <ShortDate at={salon.subscription.renewsAt} /> : "—"} <T ar="— جددي من صفحة الاشتراك" />
            </>
          ) : subStateNow === "TRIAL" ? (
            <>
              <T ar="تجربة مجانية · فاضل" /> {renewDays} <T ar="يوم" /> <T ar="· بعدها" />{" "}
              <Price p={salon.subscription?.price ?? money.subscriptionSalon} /> <T ar="/ شهرياً" />
            </>
          ) : (
            <>
              <Price p={salon.subscription?.price ?? money.subscriptionSalon} /><T ar="/ شهرياً · التجديد" /> {salon.subscription ? <ShortDate at={salon.subscription.renewsAt} /> : "—"} <T ar="· فاضل" /> {renewDays} <T ar="يوم" />
            </>
          )}
        </div>
        <div className="mt-2 flex items-center gap-1.5 rounded-xl bg-blush px-2.5 py-1.5 text-[13px] font-semibold text-soft">
          <IconCalendar size={11} className="text-rosedeep" /> <T ar="عمولة الشهر على الدفع بالكارت بس — بند لوحده، مش على سعر الخدمة" /> </div>
      </div>
      )}
    </>
  );
}
