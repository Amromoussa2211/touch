import Link from "next/link";
import { db } from "@/lib/db";
import { T } from "@/components/t";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { Price, ShortDate } from "@/components/l10n";
import { ORDER_STATUSES, PAYMENT_METHOD_LABEL, SELLER_NEXT, isTouchOrder, shopStatusLabel } from "@/lib/shop";
import {
  advanceSellerOrder,
  cancelOrderByAdmin,
  collectSellerCash,
  confirmInstapayPayment,
  startPlatformOrder,
} from "@/lib/shop-actions";
import { prettyPhone } from "@/lib/format";

export const dynamic = "force-dynamic";

/**
 * The platform's view of every shop order.
 *
 * The filters are the shop's own states, in the order an order walks them, so a
 * filter never says "no-show" or "confirmed appointment" on a parcel. A mixed order
 * is one row here, with each seller's part named under it.
 */
export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const locale = await getLocale();
  const sp = await searchParams;
  const status = ORDER_STATUSES.includes(sp.status as never) ? sp.status : undefined;
  const [orders, counts] = await Promise.all([
    db.order.findMany({
      where: status ? { status: status as never } : {},
      orderBy: { createdAt: "desc" },
      take: 60,
      include: {
        items: { include: { product: { select: { nameEn: true } } } },
        customer: true,
        sellers: { include: { salon: { select: { name: true, nameEn: true } } } },
      },
    }),
    db.order.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const total = orders.filter((o) => o.status !== "CANCELLED" && o.status !== "EXPIRED").reduce((a, o) => a + o.total, 0);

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
            <T ar={shopStatusLabel(s, false).ar} /> <span className="num">{countOf(s)}</span>
          </Link>
        ))}
      </div>

      <div className="mt-2 grid grid-cols-1 gap-1.5 px-[22px] md:grid-cols-2 md:items-start md:gap-2 md:px-0">
        {orders.map((o) => {
          const touchLines = o.items.filter((i) => !i.salonId);
          const touchPart = o.sellers.find((s) => !s.salonId) ?? null;
          const touch = isTouchOrder(o.sellers, touchLines.length > 0);
          const statusLabel = shopStatusLabel(o.status, touch);
          // Touch's own part is the platform's to run: it needs starting, then it walks the
          // same ladder a seller walks, and it never waits for an acceptance nobody gives
          const touchNext = touchPart ? SELLER_NEXT[touchPart.status] ?? [] : ["CONFIRMED"];
          // an order still at the door needs someone to start it; one already moving does not
          const touchWaiting = ["AWAITING_PAYMENT", "PENDING", "PAID"].includes(o.status);
          const touchNeedsStart = touchLines.length > 0 && (!touchPart ? touchWaiting : touchNext.includes("CONFIRMED"));
          // an order already being prepared is not started again, its missing part is recovered
          const touchStarted = !touchWaiting;
          return (
          <div key={o.id} className="rounded-2xl bg-white/[.07] p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <Link href={`/order/${o.id}`} className="num text-[13px] font-extrabold underline decoration-white/30">{o.number}</Link>
                <div className="num mt-1 text-[13px] font-semibold text-white/45">
                  <ShortDate at={o.createdAt} /> · {o.customer.name} · <span dir="ltr" className="num">{prettyPhone(o.phone)}</span>
                </div>
                <div className="mt-0.5 text-[13px] font-semibold text-white/45">
                  {locale === "en" ? PAYMENT_METHOD_LABEL[o.paymentMethod].en : PAYMENT_METHOD_LABEL[o.paymentMethod].ar}
                  {o.paymentMethod === "INSTAPAY" && !o.paidAt ? <span className="text-warnon"> · <T ar="مستني تأكيد التحويل" /></span> : null}
                  {o.sellers.length > 1 ? <span className="text-white/70"> · <T ar="طلب مختلط" /> ({o.sellers.length})</span> : null}
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[12px] font-bold text-white/80">
                <T ar={statusLabel.ar} />
              </span>
            </div>

            {/* each seller's own part, and where it stands */}
            {o.sellers.map((s) => (
              <div key={s.id} className="mt-1 flex items-center justify-between gap-2 text-[12px] font-semibold text-white/55">
                <span className="truncate">
                  {s.salon ? (locale === "en" && s.salon.nameEn ? s.salon.nameEn : s.salon.name) : locale === "en" ? "Touch" : "Touch · المنصة"}
                </span>
                <span className="num shrink-0"><T ar={shopStatusLabel(s.status, !s.salonId).ar} /> · <Price p={s.subtotal - s.commission} /></span>
              </div>
            ))}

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

            {/* Touch's own part, with the one button that moves it forward */}
            {touchLines.length ? (
              <div className={`mt-2 rounded-xl border p-2 ${touchNeedsStart ? "border-warnon/50 bg-warnon/10" : "border-white/10 bg-black/20"}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-bold text-white/80">
                    <T ar="تجهيز Touch" />
                    {touchNeedsStart ? <span className="ms-1 rounded-full bg-warnon/20 px-1.5 py-0.5 text-[11px] font-bold text-warnon"><T ar="محتاج إجراء" /></span> : null}
                  </span>
                  <span className="num shrink-0 text-[12px] font-bold text-white/60">
                    <T ar={shopStatusLabel(touchPart?.status ?? o.status, true).ar} /> · <Price p={touchLines.reduce((n, i) => n + i.price * i.qty, 0)} />
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {touchNeedsStart || !touchPart ? (
                    <form action={startPlatformOrder}>
                      <input type="hidden" name="orderId" value={o.id} />
                      <button className="h-[30px] rounded-xl bg-rose px-2.5 text-[12px] font-bold text-white">
                        <T ar={touchStarted ? "كمّل التجهيز" : "ابدأ التجهيز"} />
                      </button>
                    </form>
                  ) : null}
                  {!touchNeedsStart && touchPart
                    ? (["READY", "SHIPPED", "DELIVERED"] as const)
                        .filter((step) => touchNext.includes(step))
                        .map((step) => (
                          <form key={step} action={advanceSellerOrder}>
                            <input type="hidden" name="orderId" value={o.id} />
                            <input type="hidden" name="salonId" value="" />
                            <input type="hidden" name="to" value={step} />
                            <button className="h-[30px] rounded-xl bg-rose px-2.5 text-[12px] font-bold text-white">
                              <T ar={step === "READY" ? "جاهز" : step === "SHIPPED" ? "اتشحن" : "اتسلّم"} />
                            </button>
                          </form>
                        ))
                    : null}
                  {touchPart && touchPart.status === "DELIVERED" && o.paymentMethod === "COD" && !touchPart.codCollectedAt ? (
                    <form action={collectSellerCash}>
                      <input type="hidden" name="orderId" value={o.id} />
                      <input type="hidden" name="salonId" value="" />
                      <button className="h-[30px] rounded-xl bg-white/10 px-2.5 text-[12px] font-bold text-white/70"><T ar="سجّل تحصيل الكاش" /></button>
                    </form>
                  ) : null}
                </div>
              </div>
            ) : null}

            <div className="mt-2 flex flex-wrap gap-1.5">
              {o.status === "AWAITING_PAYMENT" ? (
                <form action={confirmInstapayPayment}>
                  <input type="hidden" name="orderId" value={o.id} />
                  <button className="h-[30px] rounded-xl bg-rose px-2.5 text-[12px] font-bold text-white"><T ar="تأكيد التحويل" /></button>
                </form>
              ) : null}
              {o.status !== "CANCELLED" && o.status !== "DELIVERED" && o.status !== "EXPIRED" ? (
                <form action={cancelOrderByAdmin} className="flex flex-1 gap-1">
                  <input type="hidden" name="orderId" value={o.id} />
                  <input name="reason" placeholder="سبب الإلغاء" className="h-[30px] min-w-0 flex-1 rounded-xl bg-white/[.06] px-2 text-[12px] font-semibold text-white outline-none" />
                  <button className="h-[30px] shrink-0 rounded-xl bg-white/10 px-2 text-[12px] font-bold text-white/70"><T ar="إلغاء" /></button>
                </form>
              ) : null}
            </div>
          </div>
          );
        })}
      </div>
    </div>
  );
}
