import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/session";
import { ownerCustomers, ownerSalon } from "@/lib/queries";
import { Pill } from "@/components/ui";
import { IconSearch, IconChevron } from "@/components/icons";
import { shortDateIn, prettyPhone } from "@/lib/format";
import { getLocale } from "@/lib/locale";
import { formatEGP } from "@/lib/money";
import { T } from "@/components/t";
import { Avatar } from "@/components/avatar";
import { Price } from "@/components/l10n";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireOwner();
  const salon = await ownerSalon(user.id);
  if (!salon) redirect("/welcome");
  const sp = await searchParams;
  const locale = await getLocale();
  const rows = await ownerCustomers(salon.id, sp.q);
  const vip = rows.filter((c) => c.isVip).length;
  const fresh = rows.filter((c) => c.visits <= 4).length;

  return (
    <>
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="العملاء" /></h1>
        <div className="mt-1 text-[13px] font-semibold text-muted">
          {salon.name} · <span className="num">{rows.length}</span> <T ar="عميلات" /> </div>

        <form action="/owner/customers" className="mt-3 flex h-[42px] items-center gap-2 rounded-xl bg-card px-3 shadow-soft">
          <IconSearch size={14} className="text-muted" />
          <input name="q" defaultValue={sp.q ?? ""} placeholder="ابحثي بالاسم أو رقم الموبايل" className="min-w-0 flex-1 bg-transparent text-[13px] font-semibold outline-none" />
        </form>

        <div className="mt-2.5 flex gap-1.5">
          <Pill tone="rose"><T ar="الكل" /> {rows.length}</Pill>
          <Pill tone="amber">VIP {vip}</Pill>
          <Pill tone="green"><T ar="جديدة" /> {fresh}</Pill>
        </div>
      </div>

      <div className="mt-3 space-y-1.5 px-[22px]">
        {rows.map((c) => (
          <Link key={c.id} href={`/owner/customers/${c.id}`} className="flex items-center gap-2.5 rounded-2xl bg-card p-2.5 shadow-soft">
            <Avatar url={c.avatarUrl} name={c.name} size={40} ring={false} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[13px] font-bold">{c.name}</span>
                {c.isVip ? <Pill tone="rose">VIP</Pill> : null}
              </div>
              <div className="num mt-0.5 flex flex-wrap items-center gap-x-1 text-[13px] font-semibold text-muted">
                <span>
                  {c.visits} <T ar="زيارة · آخر زيارة" /> {c.lastVisit ? shortDateIn(c.lastVisit, locale) : "—"}
                </span>
                <span aria-hidden>·</span>
                <span dir="ltr" className="num">{prettyPhone(c.phone)}</span>
              </div>
            </div>
            <div className="shrink-0 text-left">
              <div className="num text-[13px] font-extrabold text-rosedeep"><Price p={c.spent} /></div>
              <div className="num text-[13px] font-bold text-muted">{c.clientRating.toFixed(1)} ★</div>
            </div>
            <IconChevron size={11} className="text-muted" />
          </Link>
        ))}
      </div>
    </>
  );
}
