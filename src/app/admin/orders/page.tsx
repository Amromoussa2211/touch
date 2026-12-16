import Link from "next/link";
import { db } from "@/lib/db";
import { T } from "@/components/t";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { Price, ShortDate } from "@/components/l10n";
import { ORDER_STATUSES, ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL } from "@/lib/shop";
import { OrderStatusActions } from "@/components/order-status";
import { prettyPhone } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const locale = await getLocale();
  const sp = await searchParams;
  const status = ORDER_STATUSES.includes(sp.status as never) ? sp.status : undefined;
  const [orders, counts] = await Promise.all([
    db.order.findMany({
      where: status ? { status: status as never } : {},
      orderBy: { createdAt: "desc" },
      take: 60,
      include: { items: { include: { product: { select: { nameEn: true } } } }, customer: true, salon: { select: { name: true, nameEn: true } } },
    }),
    db.order.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const total = orders.filter((o) => o.status !== "CANCELLED").reduce((a, o) => a + o.total, 0);

  return (
    <div className="pb-4">
      <div className="px-[22px] pt-5 md:px-0">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="طلبات المتجر" /></h1>
        <div className="num mt-1 text-[13px] font-semibold text-white/45">
          {orders.length} <T ar="طلب معروض ·" /> <Price p={total} /> <T ar="إجمالي" />
        </div>
      </div>

      <div className="mt-3 flex gap-1.5 px-[22px] md:px-0">
        <Link href="/admin/products" className="rounded-full bg-white/[.07] px-3 py-1.5 text-[13px] font-bold text-white/60">
          <T ar="المنتجات" />
        </Link>
        <span className="rounded-full bg-white/15 px-3 py-1.5 text-[13px] font-bold text-white"><T ar="الطلبات" /></span>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5 px-[22px] pb-1 md:px-0">
        <Link href="/admin/orders" className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] font-bold ${!status ? "bg-white/15 text-white" : "bg-white/[.06] text-white/50"}`}>
          <T ar="الكل" /> <span className="num">{counts.reduce((a, c) => a + c._count._all, 0)}</span>
        </Link>
        {ORDER_STATUSES.map((s) => (
          <Link key={s} href={`/admin/orders?status=${s}`} className={`shrink-0 rounded-full px-2.5 py-1 text-[13px] font-bold ${status === s ? "bg-white/15 text-white" : "bg-white/[.06] text-white/50"}`}>
            <T ar={ORDER_STATUS_LABEL[s].ar} /> <span className="num">{countOf(s)}</span>
          </Link>
        ))}
      </div>

      <div className="mt-2 grid grid-cols-1 gap-1.5 px-[22px] md:grid-cols-2 md:items-start md:gap-2 md:px-0">
        {orders.map((o) => (
          <div key={o.id} className="rounded-2xl bg-white/[.07] p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="num text-[13px] font-extrabold">{o.number}</div>
                <div className="num mt-1 text-[13px] font-semibold text-white/45">
                  <ShortDate at={o.createdAt} /> · {o.customer.name} · <span dir="ltr" className="num">{prettyPhone(o.phone)}</span>
                </div>
                <div className="mt-0.5 text-[13px] font-semibold text-white/45">
                  {o.salon?.name ?? <T ar="منتج المنصة" />} · {locale === "en" ? PAYMENT_METHOD_LABEL[o.paymentMethod].en : PAYMENT_METHOD_LABEL[o.paymentMethod].ar}
                  {o.paymentMethod === "INSTAPAY" && !o.paidAt ? <span className="text-warnon"> · <T ar="مستني تأكيد التحويل" /></span> : null}
                </div>
              </div>
              <OrderStatusActions orderId={o.id} status={o.status} method={o.paymentMethod} admin />
            </div>
            <div className="mt-2 space-y-0.5 rounded-xl bg-black/20 px-2 py-1.5">
              {o.items.map((it) => (
                <div key={it.id} className="flex items-center justify-between gap-2 text-[13px] font-semibold">
                  <span className="truncate">{pick(locale, it.name, it.product?.nameEn)} <span className="num text-white/45">×{it.qty}</span></span>
                  <span className="num shrink-0"><Price p={it.price * it.qty} /></span>
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between text-[13px]">
              <span className="font-semibold text-white/45">
                <T ar={o.fulfillment === "PICKUP" ? "استلام من الفرع" : "توصيل"} />
                {o.address ? ` · ${pick(locale, o.address, o.addressEn)}` : ""}
              </span>
              <span className="font-extrabold"><Price p={o.total} /></span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
