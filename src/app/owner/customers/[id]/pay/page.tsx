import { notFound } from "next/navigation";
import Link from "next/link";
import { currentUser } from "@/lib/session";
import { customerProfile, ownerSalon, PAYABLE_DAYS } from "@/lib/queries";
import { TopBar } from "@/components/ui";
import { PayForm } from "./pay-form";
import { formatEGP } from "@/lib/money";
import { clock, longDate, shortDate } from "@/lib/format";
import { T } from "@/components/t";
import { Clock, LongDate, Price, ShortDate } from "@/components/l10n";
import { getMoney, pct } from "@/lib/money-settings";

export default async function PayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ booking?: string; error?: string; from?: string }>;
}) {
  const user = (await currentUser())!;
  const money = await getMoney();
  const salon = (await ownerSalon(user.id))!;
  const { id } = await params;
  const { booking: bookingId, error, from } = await searchParams;
  const data = await customerProfile(salon.id, id);
  if (!data) notFound();

  // the id in the link wins. With no id, one unpaid visit is not a guess — it is the only
  // answer — but several would be, so she picks instead of the screen picking for her.
  const explicit = bookingId ? data.bookings.find((b) => b.id === bookingId) : undefined;
  const target = explicit ?? (data.unpaid.length === 1 ? data.unpaid[0] : undefined);

  if (!target && data.unpaid.length > 1) {
    return (
      <div className="px-[22px] pb-8">
        <TopBar title="تسجيل دفع" sub={data.customer.name} back={`/owner/customers/${id}`} />
        <div className="mt-3 rounded-2xl bg-card p-3 shadow-soft">
          <div className="text-[13px] font-bold"><T ar="في أكتر من زيارة مستنية دفع — اختاري اللي اتدفعت" /></div>
          <div className="mt-2 space-y-1.5">
            {data.unpaid.map((b) => (
              <Link
                key={b.id}
                href={`/owner/customers/${id}/pay?booking=${b.id}`}
                className="flex items-center gap-2.5 rounded-xl border border-line bg-blush p-2.5"
              >
                <div className="num w-[46px] shrink-0 text-center font-kufi text-[13px] font-bold leading-tight">
                  <ShortDate at={b.startsAt} tz={salon.timezone} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-bold">{b.service.name}</div>
                  <div className="num truncate text-[13px] font-semibold text-muted">
                    <Clock at={b.startsAt} tz={salon.timezone} /> · {b.durationMin} <T ar="دقيقة" />
                  </div>
                </div>
                <div className="num shrink-0 text-[13px] font-extrabold text-rosedeep"><Price p={b.price} /></div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!target) {
    return (
      <div className="px-[22px]">
        <TopBar title="تسجيل دفع" back={`/owner/customers/${id}`} />
        <div className="mt-6 rounded-2xl bg-card p-4 text-center shadow-soft">
          <div className="text-[13px] font-bold"><T ar="مفيش زيارة مستنية دفع للعميلة دي" /></div>
          <div className="mt-1 text-[13px] font-semibold text-muted">
            <T ar="كل زياراتها متسجلة، أو الزيارة قديمة أكتر من {days} يوم" vars={{ days: PAYABLE_DAYS }} />
          </div>
          <Link
            href={`/owner/customers/${id}`}
            className="mt-3 inline-flex h-9 items-center justify-center rounded-xl border border-line px-3 text-[13px] font-bold text-soft"
          >
            <T ar="رجوع لملف العميلة" />
          </Link>
        </div>
      </div>
    );
  }

  // the visit has not happened yet: attendance, the stamp and the commission all come from
  // recording the payment, so nothing here opens before the appointment's own time
  if (target.startsAt.getTime() > Date.now()) {
    return (
      <div className="px-[22px] pb-8">
        <TopBar title="تسجيل دفع" sub={`${data.customer.name} · ${target.service.name}`} back={`/owner/customers/${id}`} />
        {error === "early" ? (
          <div className="mt-2 rounded-xl bg-neutralsoft p-2.5 text-[13px] font-bold text-soft">
            <T ar="الحجز ده وقته لسه مجاش — مينفعش يتسجل دفع قبل ميعاده" />
          </div>
        ) : null}
        <div className="mt-3 rounded-2xl bg-card p-4 text-center shadow-soft">
          <div className="text-[13px] font-bold"><T ar="لسه ميعادها مجاش" /></div>
          <div className="mt-1 text-[13px] font-semibold text-muted">
            <Clock at={target.startsAt} /> · <T ar="تسجيل الدفع بيتفتح من وقت الميعاد، مش قبله" />
          </div>
        </div>
      </div>
    );
  }

  const total = data.loyalty?.total ?? 10;
  // the counter never passes the limit: a full card waits for the reward instead
  const stampsAfter = Math.min((data.loyalty?.stamps ?? 0) + 1, total);
  const rewardReady = (data.loyalty?.stamps ?? 0) >= total;

  return (
    <div className="px-[22px] pb-8">
      <TopBar title="تسجيل دفع" sub={`${data.customer.name} · ${target.service.name}`} back={`/owner/customers/${id}`} />

      {from === "attended" ? (
        <div className="mt-2 rounded-xl bg-oksoft p-2.5 text-[13px] font-bold text-ok">
          <T ar="اتسجل إنها حضرت ✓ — سجلي الدفع هنا عشان الختم والعمولة يتسجلوا مع الزيارة" />
        </div>
      ) : null}

      <div className="mt-2 flex items-center gap-2.5 rounded-2xl bg-card p-2.5 shadow-soft">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-rosesoft to-rose font-kufi text-[14px] font-bold text-white">
          {data.customer.name.slice(0, 1)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-bold">{data.customer.name}</div>
          <div className="num truncate text-[13px] font-semibold text-muted">
            <LongDate at={target.startsAt} /> · <Clock at={target.startsAt} /> · {target.durationMin} <T ar="دقيقة" /></div>
        </div>
        <div className="num text-[13px] font-bold text-muted"><ShortDate at={data.customer.createdAt} /></div>
      </div>

      <PayForm
        bookingId={target.id}
        price={target.price}
        serviceName={target.service.name}
        stampsAfter={stampsAfter}
        total={total}
        commissionPct={pct(money.commissionSalon)}
        rewardReady={rewardReady}

      />
    </div>
  );
}
