import Link from "next/link";
import { db } from "@/lib/db";
import { platformMrr } from "@/lib/mrr";
import { markInvoicePaid, startSalonTrial } from "@/lib/admin-actions";
import { monthNameIn } from "@/lib/format";
import { T } from "@/components/t";
import { Price, ShortDate } from "@/components/l10n";
import { MrrLabel } from "@/components/mrr-label";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { getMoney } from "@/lib/money-settings";

export const dynamic = "force-dynamic";

/** how many "no subscription" rows are printed before the list asks to show the rest */
const PAGE = 12;

const TYPE: Record<string, string> = { SALON: "صالون", SPA: "سبا", INDIVIDUAL: "كوافيرة حرة" };

/**
 * The subscription, in one place the admin can act on.
 *
 * The top card is the MRR every other screen prints, with the sentence that explains it.
 * Under it are the two groups that are not in that number and still need a decision: the
 * salons that are late (what they owe, for which month, how late) and the salons that were
 * approved with no subscription row at all. Nothing here blocks a booking: the plan says a
 * salon keeps taking bookings while it is late, so this screen shows the state instead.
 */
export default async function AdminSubscriptions({ searchParams }: { searchParams: Promise<{ done?: string; all?: string }> }) {
  const locale = await getLocale();
  const money = await getMoney();
  const sp = await searchParams;
  const [mr, pendingInvoices] = await Promise.all([
    platformMrr(),
    db.invoice.findMany({
      where: { status: "PENDING" },
      select: { id: true, salonId: true, amount: true, number: true, dueDate: true },
    }),
  ]);
  const invoiceFor = new Map(pendingInvoices.map((i) => [i.salonId, i]));
  const [py, pm] = mr.period.split("-").map(Number);
  const thisMonth = `${monthNameIn(pm, locale)} ${py}`;
  const periodName = (period: string) => {
    const [y, m] = period.split("-").map(Number);
    return `${monthNameIn(m, locale)} ${y}`;
  };

  // the ones with an owner are the ones somebody can be asked to pay
  const missingOwned = mr.missing.filter((r) => r.hasOwner);
  const missingOwnerless = mr.missing.filter((r) => !r.hasOwner);
  const missingShown = sp.all === "1" ? missingOwned : missingOwned.slice(0, PAGE);

  const row = (r: (typeof mr.rows)[number], kind: "late" | "none") => {
    const inv = invoiceFor.get(r.salonId);
    return (
      <div key={r.salonId} className="rounded-xl bg-white/[.07] p-2.5">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-bold">{pick(locale, r.name, r.nameEn)}</div>
            <div className="num truncate text-[12px] font-semibold text-white/45">
              <T ar={TYPE[r.type] ?? "صالون"} /> · {pick(locale, r.district, r.districtEn)}
            </div>
          </div>
          <div className="shrink-0 text-left">
            <div className="num text-[13px] font-extrabold"><Price p={r.price} /></div>
            <div className="num text-[12px] font-bold text-warnon">
              {kind === "late" ? (
                <>
                  {r.daysLate} <T ar="يوم متأخر" />
                </>
              ) : (
                <T ar="من غير اشتراك" />
              )}
            </div>
          </div>
        </div>
        <div className="num mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-[12px] font-semibold text-white/45">
          <span><T ar="عن شهر" /> {periodName(r.period)}</span>
          {inv ? <span><T ar="فاتورة" /> {inv.number} · <T ar="استحقاق" /> <ShortDate at={inv.dueDate} /></span> : null}
          {r.renewsAt ? <span><T ar="آخر فترة مدفوعة لحد" /> <ShortDate at={r.renewsAt} /></span> : null}
        </div>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {kind === "late" && inv ? (
            <form action={markInvoicePaid} className="flex-1">
              <input type="hidden" name="id" value={inv.id} />
              <input type="hidden" name="method" value="فودافون كاش" />
              <input type="hidden" name="next" value="subscriptions" />
              <button className="tap44 flex h-[38px] w-full items-center justify-center rounded-xl bg-white/15 text-[12px] font-bold text-white">
                <T ar="سجّلي الدفع" />
              </button>
            </form>
          ) : null}
          {kind === "none" ? (
            <form action={startSalonTrial} className="flex-1">
              <input type="hidden" name="salonId" value={r.salonId} />
              <button className="tap44 flex h-[38px] w-full items-center justify-center rounded-xl bg-white/15 text-[12px] font-bold text-white">
                <T ar="ابدئي تجربة {days} يوم" vars={{ days: money.trialDays }} />
              </button>
            </form>
          ) : null}
          <Link
            href={`/admin/salons/${r.salonId}`}
            className="tap44 flex h-[38px] items-center justify-center rounded-xl bg-white/10 px-3 text-[12px] font-bold text-white/75"
          >
            <T ar="افتحي الصالون" />
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="الاشتراكات" /></h1>
        <div className="num mt-1 text-[13px] font-semibold text-white/45">
          {thisMonth} · {mr.salons} <T ar="صالون معتمد" />
        </div>
      </div>

      {sp.done === "trial" ? (
        <div className="mx-5 mt-2 rounded-xl bg-[#1F3A2A] p-2.5 text-[13px] font-bold text-[#7FD8A0]">
          <T ar="ابدأت التجربة — {days} يوم وبعدها الاشتراك" vars={{ days: money.trialDays }} /> <Price p={mr.price ?? 0} />
        </div>
      ) : null}
      {sp.done === "paid" ? (
        <div className="mx-5 mt-2 rounded-xl bg-[#1F3A2A] p-2.5 text-[13px] font-bold text-[#7FD8A0]">
          <T ar="تم تسجيل الدفع ✓" />
        </div>
      ) : null}

      <div className="mx-[22px] mt-3 rounded-2xl bg-white/[.07] p-3">
        <div className="text-[13px] font-bold"><T ar="اشتراك شهري متكرر (MRR)" /></div>
        <div className="num mt-1 font-kufi text-[24px] font-extrabold leading-none"><Price p={mr.amount} /></div>
        <div className="num mt-1.5 text-[13px] font-bold text-white/55">
          <MrrLabel mr={mr} />
        </div>
        <div className="mt-1 text-[12px] font-semibold leading-relaxed text-white/40">
          <T ar="الرقم ده هو نفسه على لوحة المنصة وصفحة موديل الإيراد. التجربة والمتأخر مش داخلين فيه — محسوبين تحت لوحدهم." />
        </div>
      </div>

      <div className="mx-[22px] mt-2 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-white/[.07] p-2.5">
          <div className="text-[12px] font-bold text-white/45"><T ar="نشط" /></div>
          <div className="num mt-0.5 text-[16px] font-extrabold text-okon">{mr.activePaying}</div>
        </div>
        <div className="rounded-xl bg-white/[.07] p-2.5">
          <div className="text-[12px] font-bold text-white/45"><T ar="متأخر" /></div>
          <div className="num mt-0.5 text-[16px] font-extrabold text-warnon">{mr.late}</div>
          {mr.overdueAmount ? (
            <div className="num text-[11px] font-bold text-white/45">
              <T ar="عليهم" /> <Price p={mr.overdueAmount} />
            </div>
          ) : null}
        </div>
        <div className="rounded-xl bg-white/[.07] p-2.5">
          <div className="text-[12px] font-bold text-white/45"><T ar="تجربة" /></div>
          <div className="num mt-0.5 text-[16px] font-extrabold">{mr.trial}</div>
        </div>
        <div className="rounded-xl bg-white/[.07] p-2.5">
          <div className="text-[12px] font-bold text-white/45"><T ar="من غير اشتراك" /></div>
          <div className="num mt-0.5 text-[16px] font-extrabold">{mr.none}</div>
        </div>
      </div>

      <div className="mt-4 flex items-baseline justify-between px-[22px]">
        <h2 className="text-[13px] font-bold"><T ar="متأخرين — محتاجين متابعة" /></h2>
        {mr.overdueAmount ? (
          <span className="num text-[12px] font-bold text-warnon"><T ar="عليهم" /> <Price p={mr.overdueAmount} /></span>
        ) : null}
      </div>
      <div className="mt-2 space-y-1.5 px-[22px]">
        {mr.overdue.length === 0 ? (
          <div className="rounded-xl bg-white/[.05] px-2.5 py-2 text-[12px] font-semibold text-white/40">
            <T ar="مفيش اشتراك متأخر." />
          </div>
        ) : (
          mr.overdue.map((r) => row(r, "late"))
        )}
      </div>

      <div className="mt-4 flex items-baseline justify-between px-[22px]">
        <h2 className="text-[13px] font-bold"><T ar="من غير اشتراك خالص" /></h2>
        <span className="num text-[12px] font-bold text-white/45">{missingOwned.length} <T ar="صالون بمالكة" /></span>
      </div>
      <div className="mt-2 space-y-1.5 px-[22px]">
        {missingOwned.length === 0 ? (
          <div className="rounded-xl bg-white/[.05] px-2.5 py-2 text-[12px] font-semibold text-white/40">
            <T ar="كل صالون معتمد عنده اشتراك أو تجربة." />
          </div>
        ) : (
          missingShown.map((r) => row(r, "none"))
        )}
        {missingOwned.length > PAGE && sp.all !== "1" ? (
          <Link href="/admin/subscriptions?all=1" className="flex h-9 items-center justify-center rounded-xl bg-white/10 text-[12px] font-bold text-white/70">
            <T ar="شوفي الباقي" /> ({missingOwned.length - PAGE})
          </Link>
        ) : null}
      </div>

      {missingOwnerless.length ? (
        <div className="mx-[22px] mt-3 rounded-xl bg-white/[.05] p-2.5 text-[12px] font-semibold leading-relaxed text-white/45">
          <span className="num">{missingOwnerless.length}</span>{" "}
          <T ar="صالون من صالونات الدليل المستوردة من غير مالكة — مفيش حد تتابعيه فيهم، فمش في اللستة فوق." />
        </div>
      ) : null}

      <div className="mx-[22px] mt-3 rounded-xl bg-white/[.05] p-2.5 text-[12px] font-semibold leading-relaxed text-white/45">
        <T ar="الصالون المتأخر لسه بياخد حجوزات في المرحلة دي — التأخير بيظهر هنا وبيتحسب في فلوس المنصة، ومش بيقفل الصالون. التجربة {days} يوم من الموافقة، وبعدها بيتحسب اشتراك شهر." vars={{ days: money.trialDays }} />
      </div>
    </div>
  );
}
