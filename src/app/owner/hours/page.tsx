import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { minToClock, rulesFor, timeOffFor, weekFor, WEEKDAY_AR } from "@/lib/hours";
import { addTimeOff, removeTimeOff, saveHours } from "@/lib/owner-actions";
import { T } from "@/components/t";
import { TopBar } from "@/components/ui";
import { PendingButton } from "@/components/pending-button";
import { longDateIn, clockIn } from "@/lib/format";

export const dynamic = "force-dynamic";

/**
 * Her week. The customer's slots come from these rows, so this screen is the one
 * that decides when the salon is bookable at all.
 */
export default async function HoursPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  if (!user.salon) redirect("/");
  const salon = user.salon;
  const sp = await searchParams;
  const week = await weekFor(salon);
  const off = await timeOffFor(salon.id);
  const rules = rulesFor(salon);
  const tz = salon.timezone;

  return (
    <div className="mx-auto w-full max-w-[430px] pb-24">
      <TopBar title="مواعيد العمل" sub={`${salon.name} · ${tz}`} back="/owner" />

      {sp.saved ? (
        <div className="mx-5 mt-2 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok">
          <T ar="اتحفظ ✓ — المواعيد اللي بتظهر للعميلات بقت على الأساس ده" />
        </div>
      ) : null}
      {sp.error === "hours" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger">
          <T ar="وقت القفل لازم يكون بعد وقت الفتح — راجعي الأيام المعلّمة" />
        </div>
      ) : null}
      {sp.error === "off" ? (
        <div className="mx-5 mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-bold text-danger">
          <T ar="تاريخ النهاية لازم يكون بعد البداية" />
        </div>
      ) : null}

      <form action={saveHours} className="mx-5 mt-4 space-y-1.5">
        <div className="rounded-2xl bg-card p-3 shadow-soft">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[13.5px] font-bold"><T ar="أيام الأسبوع" /></h2>
            <span className="text-[13px] font-semibold text-muted"><T ar="بتوقيت الصالون" /></span>
          </div>
          {week.map((d) => (
            <div key={d.weekday} className="mt-2 flex items-center gap-2">
              <span className="w-[52px] shrink-0 text-[13px] font-bold">{WEEKDAY_AR[d.weekday]}</span>
              <input
                type="time"
                name={`open_${d.weekday}`}
                defaultValue={minToClock(d.openMin)}
                className="num h-9 w-[92px] rounded-lg border border-line bg-card2 px-2 text-[13px] font-bold"
              />
              <span className="text-[13px] font-bold text-muted">—</span>
              <input
                type="time"
                name={`close_${d.weekday}`}
                defaultValue={minToClock(d.closeMin)}
                className="num h-9 w-[92px] rounded-lg border border-line bg-card2 px-2 text-[13px] font-bold"
              />
              <label className="ml-auto flex items-center gap-1 text-[13px] font-bold text-soft">
                <input type="checkbox" name={`closed_${d.weekday}`} defaultChecked={d.closed} className="h-4 w-4" />
                <T ar="مقفول" />
              </label>
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-card p-3 shadow-soft">
          <h2 className="text-[13.5px] font-bold"><T ar="قواعد الحجز" /></h2>
          <p className="mt-1 text-[13px] font-semibold text-muted">
            <T ar="القيم دي هي الافتراضية اللي المنصة اتفقت عليها، وتقدري تغيريها للصالون بتاعك." />
          </p>
          <p className="mt-1 text-[12px] font-semibold leading-relaxed text-soft">
            <T ar="المواعيد اللي جوه آخر «قبل الميعاد» دقايق مش بتتعرض للعميلة أصلاً — عشان الطلب بيتلغي قبل ما تلحقي تردي عليه." />
          </p>
          {[
            { k: "pendingTtlMin", l: "طلب الحجز يتقفل بعد كام دقيقة", v: rules.pendingTtlMin },
            { k: "pendingCloseBeforeMin", l: "أو قبل الميعاد بكام دقيقة، الأقرب فيهم", v: rules.pendingCloseBeforeMin },
            { k: "rescheduleWindowMin", l: "العميلة تقدر تغيّر الميعاد لحد كام دقيقة قبل الحجز", v: rules.rescheduleWindowMin },
            { k: "cancelLateMin", l: "إلغاء الصالون يتحسب متأخر لو قبل الميعاد بكام دقيقة", v: rules.cancelLateMin },
          ].map((r) => (
            <div key={r.k} className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-ink2"><T ar={r.l} /></span>
              <input
                type="number"
                min={0}
                name={r.k}
                defaultValue={r.v}
                className="num h-9 w-[86px] shrink-0 rounded-lg border border-line bg-card2 px-2 text-[13px] font-bold"
              />
            </div>
          ))}
        </div>

        <div className="rounded-2xl bg-card p-3 shadow-soft">
          <h2 className="text-[13.5px] font-bold"><T ar="قواعد المتجر" /></h2>
          <p className="mt-1 text-[13px] font-semibold text-muted">
            <T ar="تنطبق على طلبات منتجاتك في المتجر." />
          </p>
          {[
            { k: "orderPayTtlMin", l: "طلب إنستا باي يتقفل بعد كام دقيقة من غير تحويل", v: salon.orderPayTtlMin },
            { k: "lowStockAt", l: "المنتج يتحسب قرب يخلص لو فاضل منه كام", v: salon.lowStockAt },
          ].map((r) => (
            <div key={r.k} className="mt-2 flex items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-ink2"><T ar={r.l} /></span>
              <input
                type="number"
                min={0}
                name={r.k}
                defaultValue={r.v}
                className="num h-9 w-[86px] shrink-0 rounded-lg border border-line bg-card2 px-2 text-[13px] font-bold"
              />
            </div>
          ))}
        </div>

        <PendingButton className="grad-rose h-11 w-full rounded-xl text-[14px] font-bold text-white">
          <T ar="احفظي المواعيد" />
        </PendingButton>
      </form>

      <div className="mx-5 mt-4 rounded-2xl bg-card p-3 shadow-soft">
        <h2 className="text-[13.5px] font-bold"><T ar="إجازات ووقف مؤقت" /></h2>
        <p className="mt-1 text-[13px] font-semibold text-muted">
          <T ar="الأيام دي مش هتظهر للعميلات كمواعيد متاحة، من غير ما تلغي أي حجز بإيدك." />
        </p>
        {off.length ? (
          <div className="mt-2 space-y-1.5">
            {off.map((o) => (
              <div key={o.id} className="flex items-center justify-between gap-2 rounded-xl bg-card2 px-2.5 py-2">
                <div className="min-w-0">
                  <div className="num text-[13px] font-bold">
                    {longDateIn(o.startsAt, "ar", tz)} <span className="text-muted">→</span> {longDateIn(o.endsAt, "ar", tz)}
                  </div>
                  {o.reason ? <div className="truncate text-[13px] font-semibold text-muted">{o.reason}</div> : null}
                </div>
                <form action={removeTimeOff}>
                  <input type="hidden" name="id" value={o.id} />
                  <PendingButton className="h-8 rounded-lg bg-dangersoft px-2.5 text-[13px] font-bold text-danger">
                    <T ar="شيلها" />
                  </PendingButton>
                </form>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-2 text-[13px] font-semibold text-muted"><T ar="مفيش إجازات مسجلة" /></div>
        )}
      </div>

      <form action={addTimeOff} className="mx-5 mt-2 rounded-2xl bg-card p-3 shadow-soft">
        <div className="text-[13px] font-bold"><T ar="ضيفي إجازة" /></div>
        <div className="mt-2 flex items-center gap-2">
          <input type="date" name="from" required className="num h-9 flex-1 rounded-lg border border-line bg-card2 px-2 text-[13px] font-bold" />
          <span className="text-[13px] font-bold text-muted">→</span>
          <input type="date" name="to" required className="num h-9 flex-1 rounded-lg border border-line bg-card2 px-2 text-[13px] font-bold" />
        </div>
        <input
          name="reason"
          placeholder="السبب (اختياري) — مثال: سفر"
          className="mt-2 h-9 w-full rounded-lg border border-line bg-card2 px-2 text-[13px] font-semibold"
        />
        <PendingButton className="mt-2 h-9 w-full rounded-lg border border-line bg-card text-[13px] font-bold text-soft">
          <T ar="ضيفيها" />
        </PendingButton>
      </form>
    </div>
  );
}
