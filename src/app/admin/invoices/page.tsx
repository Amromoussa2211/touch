import { db } from "@/lib/db";
import { markInvoicePaid } from "@/lib/admin-actions";
import { formatEGP } from "@/lib/money";
import { shortDate } from "@/lib/format";
import { T } from "@/components/t";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { Price, ShortDate } from "@/components/l10n";

const LABEL: Record<string, { l: string; c: string }> = {
  PAID: { l: "مدفوعة", c: "text-[#7FD8A0]" },
  PAID_LATE: { l: "مدفوعة متأخرة", c: "text-warnon" },
  PENDING: { l: "لسه جاية", c: "text-white/50" },
};

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const locale = await getLocale();
  const sp = await searchParams;
  const invoices = await db.invoice.findMany({ include: { salon: true }, orderBy: [{ status: "asc" }, { dueDate: "desc" }], take: 80 });
  const pending = invoices.filter((i) => i.status === "PENDING");
  const paidTotal = invoices.filter((i) => i.status !== "PENDING").reduce((a, i) => a + i.amount, 0);

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="الاشتراكات والفواتير" /></h1>
        <div className="num mt-1 text-[13px] font-semibold text-white/45">
          {pending.length} <T ar="فاتورة مستنية · محصّل" /><Price p={paidTotal} />
        </div>
      </div>
      {sp.done === "paid" ? (
        <div className="mx-5 mt-2 rounded-xl bg-[#1F3A2A] p-2.5 text-[13px] font-bold text-[#7FD8A0]"><T ar="تم تسجيل الفاتورة كمدفوعة ✓" /></div>
      ) : null}

      <div className="mt-3 space-y-1.5 px-[22px]">
        {invoices.map((inv) => (
          <div key={inv.id} className="rounded-xl bg-white/[.07] p-2.5">
            <div className="flex items-center justify-between">
              <div className="min-w-0">
                <div className="truncate text-[13px] font-bold">{pick(locale, inv.salon.name, inv.salon.nameEn)}</div>
                <div className="num truncate text-[13px] font-semibold text-white/45">
                  {inv.number} <T ar="· استحقاق" /><ShortDate at={inv.dueDate} />
                </div>
              </div>
              <div className="shrink-0 text-left">
                <div className="num text-[13px] font-extrabold"><Price p={inv.amount} /></div>
                <div className={`text-[13px] font-bold ${LABEL[inv.status].c}`}><T ar={LABEL[inv.status].l} /></div>
              </div>
            </div>
            {inv.status === "PENDING" ? (
              <form action={markInvoicePaid} className="mt-1.5 flex gap-1.5">
                <input type="hidden" name="id" value={inv.id} />
                <input type="hidden" name="method" value="فودافون كاش" />
                <button className="flex-1 rounded-md bg-white/15 py-1 text-[13px] font-bold text-white/80"><T ar="تسجيل دفع فودافون كاش" /></button>
              </form>
            ) : (
              <div className="mt-1 text-[13px] font-semibold text-white/35">
                {inv.paidAt ? (
                  <>
                    <T ar="اتدفعت" /> <ShortDate at={inv.paidAt} />
                  </>
                ) : null}{" "}
                {inv.method ? <span>· <T ar={inv.method} /></span> : null}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
