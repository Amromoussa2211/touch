import Link from "next/link";
import { db } from "@/lib/db";
import { T } from "@/components/t";
import { Price, ShortDate } from "@/components/l10n";
import { clock } from "@/lib/format";
import { prettyPhone } from "@/lib/format";

export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = {
  PENDING: "مستني رد الصالون",
  CONFIRMED: "متأكد",
  DECLINED: "اترفض",
  CANCELLED: "اتلغى",
  COMPLETED: "خلص",
  NO_SHOW: "ماجتش",
  UNRESOLVED: "من غير تأكيد",
};

/**
 * Every booking on the platform, for the admin: one list, with the salon, the customer,
 * the money and the state. The salon's own screen shows its bookings; this one shows all
 * of them, which is what a platform-wide view is for.
 */
export default async function AdminBookings({ searchParams }: { searchParams: Promise<{ status?: string; day?: string }> }) {
  const sp = await searchParams;
  const status = sp.status && STATUS[sp.status] ? sp.status : undefined;
  // a day, as Cairo reads it
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.day ?? "") ? sp.day! : undefined;
  const from = day ? new Date(`${day}T00:00:00+02:00`) : undefined;
  const to = day ? new Date(`${day}T23:59:59+02:00`) : undefined;

  const [rows, counts] = await Promise.all([
    db.booking.findMany({
      where: {
        ...(status ? { status: status as never } : {}),
        ...(from && to ? { startsAt: { gte: from, lte: to } } : {}),
      },
      orderBy: { startsAt: "desc" },
      take: 80,
      include: {
        salon: { select: { name: true } },
        customer: { select: { name: true, phone: true } },
        service: { select: { name: true } },
        payment: { select: { amount: true, method: true } },
      },
    }),
    db.booking.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const total = rows.reduce((a, b) => a + b.price, 0);

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="كل الحجوزات" /></h1>
        <div className="num mt-1 text-[13px] font-semibold text-white/45">
          {rows.length} <T ar="حجز معروض ·" /> <Price p={total} /> <T ar="قيمة" />
        </div>
      </div>

      <form className="mx-[22px] mt-3 flex gap-1.5" action="/admin/bookings">
        <input
          type="date"
          name="day"
          defaultValue={day ?? ""}
          className="num h-9 rounded-xl bg-white/10 px-2 text-[12px] font-semibold text-white outline-none"
        />
        <select name="status" defaultValue={status ?? ""} className="h-9 flex-1 rounded-xl bg-white/10 px-2 text-[12px] font-semibold text-white outline-none">
          <option value=""><T ar="كل الحالات" /></option>
          {Object.entries(STATUS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <button className="h-9 shrink-0 rounded-xl bg-rose px-3 text-[12px] font-bold text-white"><T ar="فلترة" /></button>
      </form>

      <div className="mt-2 flex flex-wrap gap-1.5 px-[22px]">
        <Link href="/admin/bookings" className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${!status ? "bg-white/15 text-white" : "bg-white/[.06] text-white/50"}`}>
          <T ar="الكل" /> <span className="num">{counts.reduce((a, c) => a + c._count._all, 0)}</span>
        </Link>
        {Object.entries(STATUS).map(([k, v]) => (
          <Link key={k} href={`/admin/bookings?status=${k}`} className={`rounded-full px-2.5 py-1 text-[12px] font-bold ${status === k ? "bg-white/15 text-white" : "bg-white/[.06] text-white/50"}`}>
            <T ar={v} /> <span className="num">{countOf(k)}</span>
          </Link>
        ))}
      </div>

      <div className="mt-2 space-y-1.5 px-[22px]">
        {rows.length === 0 ? (
          <div className="rounded-xl bg-white/[.07] p-3 text-center text-[12px] font-semibold text-white/40"><T ar="مفيش حجوزات بالفلتر ده." /></div>
        ) : null}
        {rows.map((b) => (
          <div key={b.id} className="rounded-xl bg-white/[.07] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 truncate text-[13px] font-bold">{b.salon.name} · {b.service.name}</span>
              <span className="num shrink-0 text-[11px] font-semibold text-white/40"><T ar={STATUS[b.status] ?? b.status} /></span>
            </div>
            <div className="num mt-0.5 text-[12px] font-semibold text-white/50">
              <ShortDate at={b.startsAt} /> · {clock(b.startsAt, "Africa/Cairo")} · {b.customer.name} · <span dir="ltr">{prettyPhone(b.customer.phone)}</span>
              {b.source === "salon" ? <span className="text-white/35"> · <T ar="سجّله الصالون" /></span> : null}
            </div>
            <div className="mt-0.5 flex items-center justify-between text-[12px] font-semibold text-white/40">
              <span>{b.payment ? <>{b.payment.method} · <Price p={b.payment.amount} /></> : <T ar="مفيش دفعة مسجلة" />}</span>
              <span className="num"><Price p={b.price} /></span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
