import { db } from "@/lib/db";
import { formatEGP } from "@/lib/money";
import { clock, longDate, monthStartIn } from "@/lib/format";
import { T } from "@/components/t";
import { Clock, LongDate, Price } from "@/components/l10n";

export default async function CommissionsPage() {
  // Cairo's month, not the server's: Vercel runs in UTC and Egypt is UTC+2 in winter, UTC+3 in summer
  const monthStart = monthStartIn("Africa/Cairo");
  const [rows, total, subs] = await Promise.all([
    db.ledgerEntry.findMany({
      // every ledger line that names a booking, so a redeemed reward is not invisible
      where: { kind: { in: ["COMMISSION", "REWARD"] } },
      include: { salon: true, booking: { include: { service: true } } },
      orderBy: { occurredAt: "desc" },
      take: 40,
    }),
    db.ledgerEntry.aggregate({ where: { kind: "COMMISSION", occurredAt: { gte: monthStart } }, _sum: { amount: true } }),
    db.ledgerEntry.aggregate({ where: { kind: "SUBSCRIPTION" }, _sum: { amount: true } }),
  ]);

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="دفتر الحسابات" /></h1>
        <div className="mt-1 text-[13px] font-semibold text-white/45"><T ar="عمولة 4% على الدفع بالكارت بس · الكاش من غير عمولة · والمكافأة المستبدلة بتتسجل بصفر من غير عمولة" /></div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 px-[22px]">
        <div className="rounded-2xl bg-white/[.07] p-3">
          <div className="text-[13px] font-bold text-white/45"><T ar="عمولات الشهر (4%)" /></div>
          <div className="num mt-1 font-kufi text-[17px] font-bold"><Price p={total._sum.amount ?? 0} /></div>
        </div>
        <div className="rounded-2xl bg-white/[.07] p-3">
          <div className="text-[13px] font-bold text-white/45"><T ar="اشتراكات محصّلة (كل الفترات)" /></div>
          <div className="num mt-1 font-kufi text-[17px] font-bold"><Price p={subs._sum.amount ?? 0} /></div>
        </div>
      </div>

      <div className="mt-3 space-y-1.5 px-[22px]">
        {/* the rate on each line is the line's own: commission rows written before 19 Dec 2026
            were charged at 1% and are never rewritten, so a flat "4%" here would misstate them */}
        {rows.map((r) => (
          <div key={r.id} className="flex items-center gap-2.5 rounded-xl bg-white/[.07] p-2.5">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-bold">{r.salon?.name ?? "منصة Touch"}</div>
              <div className="truncate text-[13px] font-semibold text-white/45">
                {r.booking?.service.name ?? r.description} · <LongDate at={r.occurredAt} /> <Clock at={r.occurredAt} />
              </div>
            </div>
            <div className="shrink-0 text-left">
              <div className="num text-[13px] font-extrabold text-warnon"><Price p={r.amount} /></div>
              <div className="text-[13px] font-semibold text-white/35">
                {r.kind === "REWARD" ? <T ar="مكافأة" /> : r.booking?.price ? `${Math.round((r.amount / r.booking.price) * 100)}%` : "—"}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
