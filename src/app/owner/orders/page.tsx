import Link from "next/link";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/session";
import { ownerSalon } from "@/lib/queries";
import { db } from "@/lib/db";
import { T } from "@/components/t";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { Pill } from "@/components/ui";
import { Price, ShortDate } from "@/components/l10n";
import { ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL } from "@/lib/shop";
import { OrderStatusActions } from "@/components/order-status";
import { prettyPhone } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function OwnerOrders() {
  const locale = await getLocale();
  const user = await requireOwner();
  const salon = await ownerSalon(user.id);
  if (!salon) redirect("/welcome");
  const orders = await db.order.findMany({
    where: { salonId: salon.id },
    orderBy: { createdAt: "desc" },
    take: 60,
    include: { items: { include: { product: { select: { nameEn: true } } } }, customer: true },
  });
  const open = orders.filter((o) => o.status === "PENDING" || o.status === "CONFIRMED" || o.status === "READY").length;
  const total = orders.filter((o) => o.status !== "CANCELLED").reduce((a, o) => a + o.total, 0);

  return (
    <>
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="طلبات المتجر" /></h1>
        <div className="num mt-1 text-[13px] font-semibold text-muted">
          {orders.length} <T ar="طلب ·" /> {open} <T ar="شغال ·" /> <Price p={total} /> <T ar="إجمالي" />
        </div>
        <div className="mt-3 flex gap-1.5">
          <Link href="/owner/products" className="flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-[13px] font-bold text-muted shadow-soft">
            <T ar="منتجاتي" />
          </Link>
          <Pill tone="rose"><T ar="الطلبات" /></Pill>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="mx-[22px] mt-4 rounded-2xl bg-card p-4 text-center text-[13px] font-semibold text-muted shadow-soft">
          <T ar="لسه مفيش طلبات على منتجاتك." />
        </div>
      ) : (
        <div className="mt-3 space-y-1.5 px-[22px]">
          {orders.map((o) => (
            <div key={o.id} className="rounded-2xl bg-card p-3 shadow-soft">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="num text-[13px] font-extrabold">{o.number}</span>
                    <Pill tone={o.status === "CANCELLED" ? "red" : o.status === "DELIVERED" ? "green" : "amber"}>
                      <T ar={ORDER_STATUS_LABEL[o.status].ar} />
                    </Pill>
                  </div>
                  <div className="num mt-1 text-[13px] font-semibold text-muted">
                    <ShortDate at={o.createdAt} /> · {o.customer.name} · <span dir="ltr" className="num">{prettyPhone(o.phone)}</span>
                  </div>
                  <div className="mt-0.5 text-[13px] font-semibold text-muted">
                    {locale === "en" ? PAYMENT_METHOD_LABEL[o.paymentMethod].en : PAYMENT_METHOD_LABEL[o.paymentMethod].ar}
                  </div>
                </div>
                <OrderStatusActions orderId={o.id} status={o.status} method={o.paymentMethod} />
              </div>

              <div className="mt-2 space-y-0.5 rounded-xl bg-neutralsoft px-2 py-1.5">
                {o.items.map((it) => (
                  <div key={it.id} className="flex items-center justify-between gap-2 text-[13px] font-semibold">
                    <span className="truncate">{pick(locale, it.name, it.product?.nameEn)} <span className="num text-muted">×{it.qty}</span></span>
                    <span className="num shrink-0"><Price p={it.price * it.qty} /></span>
                  </div>
                ))}
              </div>

              <div className="mt-2 flex items-center justify-between">
                <span className="text-[13px] font-semibold text-muted">
                  <T ar={o.fulfillment === "PICKUP" ? "استلام من الفرع" : "توصيل"} />
                  {o.address ? ` · ${pick(locale, o.address, o.addressEn)}` : ""}
                </span>
                <span className="text-[13px] font-extrabold"><Price p={o.total} /></span>
              </div>
              {o.note ? <div className="mt-1 rounded-lg bg-blush px-2 py-1 text-[13px] font-semibold text-soft"><T ar="ملاحظة العميلة:" /> {o.note}</div> : null}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
