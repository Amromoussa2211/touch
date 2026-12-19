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
import { ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, SELLER_NEXT } from "@/lib/shop";
import { acceptSellerOrder, advanceSellerOrder, collectSellerCash, declineSellerOrder } from "@/lib/shop-actions";
import { prettyPhone } from "@/lib/format";

export const dynamic = "force-dynamic";

/**
 * The seller's own orders.
 *
 * A mixed order reaches every seller in it, but each one opens their own part: their
 * lines, their money, their steps. Nothing here shows another seller's products or
 * another seller's total.
 */
export default async function OwnerOrders() {
  const locale = await getLocale();
  const user = await requireOwner();
  const salon = await ownerSalon(user.id);
  if (!salon) redirect("/welcome");

  const parts = await db.orderSeller.findMany({
    where: { salonId: salon.id },
    orderBy: { createdAt: "desc" },
    take: 60,
    include: {
      order: { include: { customer: { select: { name: true } }, items: { where: { salonId: salon.id } } } },
    },
  });

  const waiting = parts.filter((p) => p.status === "PENDING" || p.status === "PAID").length;
  const open = parts.filter((p) => p.status === "CONFIRMED" || p.status === "READY" || p.status === "SHIPPED").length;
  const net = parts
    .filter((p) => p.status !== "CANCELLED" && p.status !== "EXPIRED")
    .reduce((a, p) => a + (p.subtotal - p.commission), 0);

  return (
    <>
      <div className="px-[22px] pt-5">
        <h1 className="font-kufi text-[19px] font-bold"><T ar="طلبات المتجر" /></h1>
        <div className="num mt-1 text-[13px] font-semibold text-muted">
          {parts.length} <T ar="طلب ·" /> {waiting} <T ar="مستني قبولك ·" /> {open} <T ar="شغال ·" /> <Price p={net} /> <T ar="صافي مبيعاتك" />
        </div>
        <div className="mt-3 flex gap-1.5">
          <Link href="/owner/products" className="flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-[13px] font-bold text-muted shadow-soft">
            <T ar="منتجاتي" />
          </Link>
          <Pill tone="rose"><T ar="الطلبات" /></Pill>
        </div>
      </div>

      {parts.length === 0 ? (
        <div className="mx-[22px] mt-4 rounded-2xl bg-card p-4 text-center text-[13px] font-semibold text-muted shadow-soft">
          <T ar="لسه مفيش طلبات على منتجاتك." />
        </div>
      ) : (
        <div className="mt-3 space-y-1.5 px-[22px]">
          {parts.map((p) => {
            const o = p.order;
            const next = SELLER_NEXT[p.status] ?? [];
            return (
              <div key={p.id} className="rounded-2xl bg-card p-3 shadow-soft">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Link href={`/order/${o.id}`} className="num text-[13px] font-extrabold underline decoration-line">{o.number}</Link>
                      <Pill tone={p.status === "CANCELLED" || p.status === "EXPIRED" ? "red" : p.status === "DELIVERED" ? "green" : p.status === "SHIPPED" ? "sage" : "amber"}>
                        <T ar={ORDER_STATUS_LABEL[p.status].ar} />
                      </Pill>
                    </div>
                    <div className="num mt-1 text-[13px] font-semibold text-muted">
                      <ShortDate at={o.createdAt} /> · {o.customer.name} · <span dir="ltr" className="num">{prettyPhone(o.phone)}</span>
                    </div>
                    <div className="mt-0.5 text-[13px] font-semibold text-muted">
                      {locale === "en" ? PAYMENT_METHOD_LABEL[o.paymentMethod].en : PAYMENT_METHOD_LABEL[o.paymentMethod].ar}
                      {p.status === "PENDING" || p.status === "PAID" ? <span className="text-warn"> · <T ar="مستني قبولك" /></span> : null}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[11px] font-semibold text-muted"><T ar="صافي جزءك" /></div>
                    <b className="num text-[14px] font-extrabold text-rosedeep"><Price p={p.subtotal - p.commission} /></b>
                  </div>
                </div>

                <div className="mt-2 space-y-0.5 rounded-xl bg-neutralsoft px-2 py-1.5">
                  {o.items.map((it) => (
                    <div key={it.id} className="flex items-center justify-between gap-2 text-[13px] font-semibold">
                      <span className="truncate">{pick(locale, it.name, null)} <span className="num text-muted">×{it.qty}</span></span>
                      <span className="num shrink-0"><Price p={it.price * it.qty} /></span>
                    </div>
                  ))}
                  {p.commission > 0 ? (
                    <div className="flex items-center justify-between gap-2 border-t border-line pt-1 text-[12px] font-semibold text-muted">
                      <T ar="عمولة المنصة (خصم)" /> <span className="num"><Price p={p.commission} /></span>
                    </div>
                  ) : null}
                </div>

                <div className="mt-1.5 flex items-center justify-between text-[13px] font-semibold text-muted">
                  <span>
                    <T ar={o.fulfillment === "PICKUP" ? "استلام من الفرع" : "توصيل"} />
                    {o.address ? ` · ${o.address}` : ""}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {next.includes("CONFIRMED") ? (
                    <form action={acceptSellerOrder}>
                      <input type="hidden" name="orderId" value={o.id} />
                      <input type="hidden" name="salonId" value={salon.id} />
                      <button className="h-[30px] rounded-xl bg-rose px-2.5 text-[12px] font-bold text-white"><T ar="قبول الطلب" /></button>
                    </form>
                  ) : null}
                  {(["READY", "SHIPPED", "DELIVERED"] as const)
                    .filter((s) => next.includes(s))
                    .map((s) => (
                      <form key={s} action={advanceSellerOrder}>
                        <input type="hidden" name="orderId" value={o.id} />
                        <input type="hidden" name="salonId" value={salon.id} />
                        <input type="hidden" name="to" value={s} />
                        <button className="h-[30px] rounded-xl bg-rose px-2.5 text-[12px] font-bold text-white">
                          <T ar={s === "READY" ? "جاهز" : s === "SHIPPED" ? "اتشحن" : "اتسلّم"} />
                        </button>
                      </form>
                    ))}
                  {o.paymentMethod === "COD" && p.status === "DELIVERED" && !p.codCollectedAt ? (
                    <form action={collectSellerCash}>
                      <input type="hidden" name="orderId" value={o.id} />
                      <input type="hidden" name="salonId" value={salon.id} />
                      <button className="h-[30px] rounded-xl border border-line bg-card px-2 text-[12px] font-bold text-ink"><T ar="تحصيل الكاش" /></button>
                    </form>
                  ) : null}
                  {next.includes("CANCELLED") ? (
                    <form action={declineSellerOrder} className="flex flex-1 gap-1">
                      <input type="hidden" name="orderId" value={o.id} />
                      <input type="hidden" name="salonId" value={salon.id} />
                      <input name="reason" required placeholder="سبب الاعتذار" className="h-[30px] min-w-0 flex-1 rounded-xl border border-line bg-card px-2 text-[12px] font-semibold outline-none focus:border-rose" />
                      <button className="h-[30px] shrink-0 rounded-xl border border-line bg-card px-2 text-[12px] font-bold text-muted"><T ar="اعتذري" /></button>
                    </form>
                  ) : null}
                </div>
                {p.cancelReason ? (
                  <div className="mt-1.5 rounded-lg bg-dangersoft px-2 py-1 text-[12px] font-semibold text-danger"><T ar="السبب:" /> {p.cancelReason}</div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
