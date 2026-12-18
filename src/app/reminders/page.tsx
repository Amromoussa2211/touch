import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { CustomerNav, OwnerNav, Shell } from "@/components/nav";
import { TopBar } from "@/components/ui";
import { customerPendingCount } from "@/lib/queries";
import { db } from "@/lib/db";
import { ensureReminders, reminderQueueFor, reminderWhen, REMINDER_KINDS, REMINDER_STATUS } from "@/lib/reminders";
import { T } from "@/components/t";
import { translate } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { clockIn, longDateIn } from "@/lib/format";
import { IconBell, IconClock } from "@/components/icons";

export default async function RemindersPage() {
  const locale = await getLocale();
  const user = await currentUser();
  if (!user) redirect("/welcome");

  await ensureReminders();
  const rows = await reminderQueueFor({ id: user.id, role: user.role });
  const counts = (rows as unknown as { counts: Record<string, number> }).counts;
  const pending = user.role === "SALON_OWNER" ? 0 : await customerPendingCount(user.id);
  const salon = user.role === "SALON_OWNER" ? await db.salon.findUnique({ where: { ownerId: user.id } }) : null;
  const ownerPending = salon ? await db.booking.count({ where: { salonId: salon.id, status: "PENDING" } }) : 0;

  const body = (
    <>
      <div className="px-[22px] pt-4">
        <div className="rounded-2xl border border-[#E7D2A8] bg-ambersoft p-3">
          <div className="text-[13px] font-extrabold text-warn"><T ar="التذكيرات بتتبعت من المنصة نفسها — مش مزوّد خارجي" /></div>
          <div className="mt-1 text-[13px] font-semibold leading-relaxed text-muted">
            <T ar="كل ميعاد بيتعملّه تذكيرين: قبل ٢٤ ساعة وقبل ساعة. التذكير بيتبعت على موبايل العميلة (push) وبيظهر في إشعاراتها في وقته، واللي لسه في الطابور معناها إن وقته مجاش أو مفيش جهاز مفعّل عليه الإشعارات." />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-4 gap-1.5">
          {[
            { k: "PENDING", n: counts?.PENDING ?? 0 },
            { k: "SENT", n: counts?.SENT ?? 0 },
            { k: "FAILED", n: counts?.FAILED ?? 0 },
            { k: "SKIPPED", n: counts?.SKIPPED ?? 0 },
          ].map((c) => (
            <div key={c.k} className="rounded-xl bg-card p-2 text-center shadow-soft">
              <div className="num font-kufi text-[15px] font-bold">{c.n}</div>
              <div className="text-[13px] font-bold text-muted">{locale === "en" ? (REMINDER_STATUS[c.k]?.labelEn ?? c.k) : (REMINDER_STATUS[c.k]?.label ?? c.k)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-1.5 px-[22px]">
        {rows.length === 0 ? (
          <div className="rounded-2xl bg-card p-4 text-center text-[13px] font-semibold text-muted shadow-soft">
            <T ar="مفيش تذكيرات لسه — بتتعمل أوتوماتيك لأي حجز جاي" />
          </div>
        ) : null}
        {rows.map((r) => {
          const st = REMINDER_STATUS[r.status] ?? REMINDER_STATUS.PENDING;
          const kd = REMINDER_KINDS.find((k) => k.kind === r.kind);
          const kind = locale === "en" ? (kd?.labelEn ?? r.kind) : (kd?.label ?? r.kind);
          const tone =
            st.tone === "green"
              ? "bg-oksoft text-ok"
              : st.tone === "red"
                ? "bg-dangersoft text-danger"
                : st.tone === "grey"
                  ? "bg-neutralsoft text-soft"
                  : "bg-ambersoft text-warn";
          return (
            <div key={r.id} className="rounded-2xl bg-card p-2.5 shadow-soft">
              <div className="flex items-start gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blush text-rosedeep">
                  <IconBell size={15} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-[13px] font-bold">{locale === "en" && r.booking.service.nameEn ? r.booking.service.nameEn : r.booking.service.name}</span>
                    <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[13px] font-extrabold ${tone}`}>{locale === "en" ? st.labelEn : st.label}</span>
                  </div>
                  <div className="mt-0.5 truncate text-[13px] font-bold text-ink2">
                    <bdi>{user.role === "SALON_OWNER" ? r.booking.customer.name : locale === "en" && r.salon.nameEn ? r.salon.nameEn : r.salon.name}</bdi>
                  </div>
                  <div className="mt-0.5 flex min-w-0 items-center gap-1 text-[13px] font-semibold text-muted">
                    <bdi className="shrink-0">{kind}</bdi>
                    {r.booking.staff ? (
                      <>
                        <span className="shrink-0">·</span>
                        <bdi className="min-w-0 truncate">{locale === "en" && r.booking.staff.nameEn ? r.booking.staff.nameEn : r.booking.staff.name}</bdi>
                      </>
                    ) : null}
                  </div>
                  {r.status === "PENDING" && r.dueAt.getTime() < Date.now() ? (
                    <div className="mt-0.5 text-[13px] font-bold text-warn">
                      <T ar="فات وقته ومستني مزوّد — لسه في الطابور" />
                    </div>
                  ) : null}
                  <div className="mt-0.5 flex min-w-0 items-center gap-1 text-[13px] font-semibold text-muted">
                    <IconClock size={9} />
                    <bdi className="num">{longDateIn(r.dueAt, locale, r.salon.timezone)}</bdi>
                    <span>·</span>
                    <bdi className="num">{clockIn(r.dueAt, locale, r.salon.timezone)}</bdi>
                  </div>
                  <div className="mt-0.5 flex min-w-0 items-center gap-1 text-[13px] font-semibold text-muted">
                    <span className="shrink-0"><T ar="الميعاد" /></span>
                    <bdi className="num">{longDateIn(r.booking.startsAt, locale, r.salon.timezone)}</bdi>
                    <span>·</span>
                    <bdi className="num">{clockIn(r.booking.startsAt, locale, r.salon.timezone)}</bdi>
                  </div>
                  {r.error ? <div className="mt-0.5 truncate text-[13px] font-bold text-danger">{r.error}</div> : null}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );

  if (user.role === "SALON_OWNER") {
    return (
      <div className="mx-auto min-h-dvh w-full max-w-[430px] pb-[92px]">
        <TopBar title={translate(locale, "التذكيرات")} sub={translate(locale, "طابور الرسايل قبل المواعيد")} back="/owner" />
        {body}
        <OwnerNav pending={ownerPending} />
      </div>
    );
  }

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <TopBar title={translate(locale, "تذكيراتي")} sub={translate(locale, "قبل ٢٤ ساعة وقبل ساعة من كل ميعاد")} back="/bookings" />
      {body}
      <div className="px-[22px] pt-3 text-center text-[13px] font-semibold text-muted">
        <Link href="/bookings" className="font-bold text-rosedeep underline"><T ar="ارجعي لحجوزاتي" /></Link>
      </div>
    </Shell>
  );
}
