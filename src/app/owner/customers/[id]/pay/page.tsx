import { notFound } from "next/navigation";
import { currentUser } from "@/lib/session";
import { customerProfile, ownerSalon } from "@/lib/queries";
import { TopBar } from "@/components/ui";
import { PayForm } from "./pay-form";
import { formatEGP } from "@/lib/money";
import { clock, longDate, shortDate } from "@/lib/format";
import { T } from "@/components/t";
import { Clock, LongDate, ShortDate } from "@/components/l10n";

export default async function PayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ booking?: string }>;
}) {
  const user = (await currentUser())!;
  const salon = (await ownerSalon(user.id))!;
  const { id } = await params;
  const { booking: bookingId } = await searchParams;
  const data = await customerProfile(salon.id, id);
  if (!data) notFound();

  const target =
    (bookingId ? data.bookings.find((b) => b.id === bookingId) : undefined) ??
    data.nextUnpaid ??
    data.upcoming;

  if (!target) {
    return (
      <div className="px-[22px]">
        <TopBar title="تسجيل دفع" back={`/owner/customers/${id}`} />
        <div className="mt-6 rounded-2xl bg-card p-4 text-center text-[13px] font-semibold text-muted"> <T ar="مفيش زيارة مستنية دفع للعميلة دي" /> </div>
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
        rewardReady={rewardReady}

      />
    </div>
  );
}
