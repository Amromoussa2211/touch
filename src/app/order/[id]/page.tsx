import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { T } from "@/components/t";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { Price } from "@/components/l10n";
import { TopBar } from "@/components/ui";
import { CancelOrder } from "@/components/cancel-order";
import { prettyPhone, longDate, clock } from "@/lib/format";
import {
  ACTOR_LABEL,
  CUSTOMER_CANCELABLE,
  EVENT_LABEL,
  PAYMENT_METHOD_LABEL,
  SELLER_NEXT,
  isTouchOrder,
  shopStatusLabel,
} from "@/lib/shop";
import {
  acceptSellerOrder,
  advanceSellerOrder,
  cancelOrderByAdmin,
  collectSellerCash,
  confirmInstapayPayment,
  declineSellerOrder,
  startPlatformOrder,
} from "@/lib/shop-actions";

export const dynamic = "force-dynamic";

const TONE: Record<string, string> = {
  AWAITING_PAYMENT: "bg-ambersoft text-warn",
  PENDING: "bg-ambersoft text-warn",
  PAID: "bg-oksoft text-ok",
  CONFIRMED: "bg-blush2 text-ink2",
  READY: "bg-blush2 text-ink2",
  SHIPPED: "bg-blush2 text-ink2",
  DELIVERED: "bg-oksoft text-ok",
  CANCELLED: "bg-dangersoft text-danger",
  EXPIRED: "bg-dangersoft text-danger",
};

/**
 * One order, one page, three readers.
 *
 * The customer, the seller and the platform admin all open this same page: each of
 * them sees the steps, when they happened and who did them, and only the buttons
 * their own role is allowed to press. A mixed order shows every seller's lines here,
 * which is exactly what the customer needs; the seller's own list shows only theirs.
 */
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const { id } = await params;
  const locale = await getLocale();
  const en = locale === "en";

  const order = await db.order.findUnique({
    where: { id },
    include: {
      customer: { select: { id: true, name: true } },
      items: { include: { product: { select: { nameEn: true } } } },
      sellers: { include: { salon: { select: { id: true, name: true, nameEn: true, ownerId: true } } }, orderBy: { createdAt: "asc" } },
      events: { orderBy: { at: "asc" } },
    },
  });
  if (!order) notFound();

  const isCustomer = order.customerId === user.id;
  const isAdmin = user.role === "SUPER_ADMIN";
  const myParts = order.sellers.filter((s) => s.salon?.ownerId === user.id);
  const isSeller = user.role === "SALON_OWNER" && myParts.length > 0;
  if (!isCustomer && !isAdmin && !isSeller) notFound();

  const tz = "Africa/Cairo";
  const back = isSeller && !isCustomer && !isAdmin ? "/owner/orders" : isAdmin && !isCustomer ? "/admin/orders" : "/orders";
  const platformLines = order.items.filter((i) => !i.salonId);
  const touchPart = order.sellers.find((s) => !s.salonId) ?? null;
  // Touch's own order: no salon sells anything in it, so nobody is waiting to accept it
  const touch = isTouchOrder(order.sellers, platformLines.length > 0);
  const commission = order.commissionTotal;

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] pb-10">
      <TopBar
        title={`${en ? "Order" : "طلب"} ${order.number}`}
        sub={`${order.createdAt ? longDate(order.createdAt, tz) : ""} · ${en ? PAYMENT_METHOD_LABEL[order.paymentMethod].en : PAYMENT_METHOD_LABEL[order.paymentMethod].ar}`}
        back={back}
      />

      <div className="px-[22px] pt-4">
        <div className="flex items-center justify-between">
          <span className={`rounded-full px-2.5 py-1 text-[13px] font-bold ${TONE[order.status] ?? "bg-blush2 text-ink2"}`}>
            {en ? shopStatusLabel(order.status, touch).en : shopStatusLabel(order.status, touch).ar}
          </span>
          <b className="num text-[15px] font-extrabold text-rosedeep"><Price p={order.total} /></b>
        </div>
        {order.cancelReason ? (
          <div className="mt-2 rounded-xl bg-dangersoft p-2.5 text-[13px] font-semibold text-danger">
            <T ar="سبب الإلغاء:" /> {order.cancelReason}
          </div>
        ) : null}
      </div>

      {/* the order itself: who it is for, how it moves, how it is paid */}
      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        {[
          { k: "العميلة", v: order.customer.name },
          { k: "التوصيل", v: order.fulfillment === "PICKUP" ? "استلام من الفرع" : order.address || "—" },
          ...(order.addressNote ? [{ k: "علامة مميزة", v: order.addressNote }] : []),
          { k: "الموبايل", v: prettyPhone(order.phone), ltr: true },
          { k: "الدفع", v: en ? PAYMENT_METHOD_LABEL[order.paymentMethod].en : PAYMENT_METHOD_LABEL[order.paymentMethod].ar },
          ...(order.note ? [{ k: "ملاحظة العميلة", v: order.note }] : []),
        ].map((row) => (
          <div key={row.k} className="flex items-start justify-between gap-3 border-b border-line py-1.5 text-[13px] last:border-b-0">
            <span className="shrink-0 font-semibold text-muted"><T ar={row.k} /></span>
            <span className="num text-right font-bold" dir={"ltr" in row && row.ltr ? "ltr" : undefined}>{row.v}</span>
          </div>
        ))}
      </div>

      {/* every seller's own part, with only their lines and only their money */}
      {order.sellers.map((part) => {
        const lines = order.items.filter((i) => i.salonId === part.salonId);
        const mine = isSeller && myParts.some((p) => p.id === part.id);
        const showMoney = mine || isAdmin;
        const next = SELLER_NEXT[part.status] ?? [];
        const isTouchPart = !part.salonId;
        const partLabel = shopStatusLabel(part.status, isTouchPart);
        return (
          <div key={part.id} className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-bold">
                {part.salon ? (en && part.salon.nameEn ? part.salon.nameEn : part.salon.name) : en ? "Touch" : "Touch · المنصة"}
                {mine ? <span className="text-[11px] font-semibold text-muted"> · <T ar="جزءك" /></span> : null}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-[12px] font-bold ${TONE[part.status] ?? "bg-blush2 text-ink2"}`}>
                {en ? partLabel.en : partLabel.ar}
              </span>
            </div>
            <div className="mt-1.5 space-y-0.5 rounded-xl bg-neutralsoft px-2 py-1.5">
              {lines.map((it) => (
                <div key={it.id} className="flex items-center justify-between gap-2 text-[13px] font-semibold">
                  <span className="truncate">
                    {pick(locale, it.name, it.product?.nameEn)} <span className="num text-muted">×{it.qty}</span>
                  </span>
                  <span className="num shrink-0"><Price p={it.price * it.qty} /></span>
                </div>
              ))}
            </div>
            {showMoney ? (
              <div className="mt-1.5 space-y-0.5 text-[13px] font-semibold">
                <div className="flex items-center justify-between text-muted">
                  <T ar="مجموع أسطرك" /> <span className="num"><Price p={part.subtotal} /></span>
                </div>
                {part.commission > 0 ? (
                  <div className="flex items-center justify-between text-muted">
                    <T ar="عمولة المنصة (خصم)" /> <span className="num"><Price p={part.commission} /></span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between font-extrabold">
                  <T ar="صافي البائع" /> <span className="num"><Price p={part.subtotal - part.commission} /></span>
                </div>
                {part.codCollectedAt ? (
                  <div className="rounded-lg bg-oksoft px-2 py-1 text-[12px] font-bold text-ok">
                    <T ar="الكاش اتحصل" /> · {clock(part.codCollectedAt, tz)}
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* the seller's own buttons: the ladder decides which ones exist */}
            {mine ? (
              <div className="mt-2 space-y-1.5">
                {next.includes("CONFIRMED") ? (
                  <form action={acceptSellerOrder}>
                    <input type="hidden" name="orderId" value={order.id} />
                    <input type="hidden" name="salonId" value={part.salonId ?? ""} />
                    <button className="h-9 w-full rounded-xl bg-rose text-[13px] font-bold text-white"><T ar="أكدي قبول الطلب" /></button>
                  </form>
                ) : null}
                {next.includes("READY") || next.includes("SHIPPED") || next.includes("DELIVERED")
                  ? (["READY", "SHIPPED", "DELIVERED"] as const)
                      .filter((s) => next.includes(s))
                      .map((s) => (
                        <form key={s} action={advanceSellerOrder}>
                          <input type="hidden" name="orderId" value={order.id} />
                          <input type="hidden" name="salonId" value={part.salonId ?? ""} />
                          <input type="hidden" name="to" value={s} />
                          <button className="h-9 w-full rounded-xl bg-rose text-[13px] font-bold text-white">
                            <T ar={s === "READY" ? "الطلب جاهز" : s === "SHIPPED" ? "اتشحن" : "اتسلّم"} />
                          </button>
                        </form>
                      ))
                  : null}
                {order.paymentMethod === "COD" && part.status === "DELIVERED" && !part.codCollectedAt ? (
                  <form action={collectSellerCash}>
                    <input type="hidden" name="orderId" value={order.id} />
                    <input type="hidden" name="salonId" value={part.salonId ?? ""} />
                    <button className="h-9 w-full rounded-xl border border-line bg-card text-[13px] font-bold text-ink"><T ar="سجّلي تحصيل الكاش" /></button>
                  </form>
                ) : null}
                {next.includes("CANCELLED") ? (
                  <form action={declineSellerOrder} className="flex gap-1.5">
                    <input type="hidden" name="orderId" value={order.id} />
                    <input type="hidden" name="salonId" value={part.salonId ?? ""} />
                    <input name="reason" required placeholder="سبب الاعتذار" className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-card px-2 text-[13px] font-semibold outline-none focus:border-rose" />
                    <button className="h-9 shrink-0 rounded-xl border border-line bg-card px-2.5 text-[13px] font-bold text-muted"><T ar="اعتذري" /></button>
                  </form>
                ) : null}
              </div>
            ) : null}

            {/* Touch's own part: the admin runs it, and it walks the same ladder */}
            {isAdmin && isTouchPart ? (
              <div className="mt-2 space-y-1.5">
                {next.includes("CONFIRMED") ? (
                  <form action={startPlatformOrder}>
                    <input type="hidden" name="orderId" value={order.id} />
                    <button className="h-9 w-full rounded-xl bg-rose text-[13px] font-bold text-white">
                      <T ar={["CONFIRMED", "READY", "SHIPPED", "DELIVERED"].includes(order.status) ? "كمّل التجهيز" : "ابدأ التجهيز"} />
                    </button>
                  </form>
                ) : null}
                {(["READY", "SHIPPED", "DELIVERED"] as const)
                  .filter((step) => next.includes(step))
                  .map((step) => (
                    <form key={step} action={advanceSellerOrder}>
                      <input type="hidden" name="orderId" value={order.id} />
                      <input type="hidden" name="salonId" value="" />
                      <input type="hidden" name="to" value={step} />
                      <button className="h-9 w-full rounded-xl bg-rose text-[13px] font-bold text-white">
                        <T ar={step === "READY" ? "الطلب جاهز" : step === "SHIPPED" ? "اتشحن" : "اتسلّم"} />
                      </button>
                    </form>
                  ))}
                {order.paymentMethod === "COD" && part.status === "DELIVERED" && !part.codCollectedAt ? (
                  <form action={collectSellerCash}>
                    <input type="hidden" name="orderId" value={order.id} />
                    <input type="hidden" name="salonId" value="" />
                    <button className="h-9 w-full rounded-xl border border-line bg-card text-[13px] font-bold text-ink"><T ar="سجّلي تحصيل الكاش" /></button>
                  </form>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}

      {/* an order placed before Touch had a fulfilment path has no part at all: it is
          shown here, and the admin can start it from this screen */}
      {platformLines.length && !touchPart ? (
        <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
          <div className="text-[13px] font-bold"><T ar="منتجات المنصة" /></div>
          <div className="mt-1.5 space-y-0.5 rounded-xl bg-neutralsoft px-2 py-1.5">
            {platformLines.map((it) => (
              <div key={it.id} className="flex items-center justify-between gap-2 text-[13px] font-semibold">
                <span className="truncate">{pick(locale, it.name, it.product?.nameEn)} <span className="num text-muted">×{it.qty}</span></span>
                <span className="num shrink-0"><Price p={it.price * it.qty} /></span>
              </div>
            ))}
          </div>
          {isAdmin && order.status !== "CANCELLED" && order.status !== "EXPIRED" ? (
            <form action={startPlatformOrder} className="mt-2">
              <input type="hidden" name="orderId" value={order.id} />
              <button className="h-9 w-full rounded-xl bg-rose text-[13px] font-bold text-white">
                <T ar={["CONFIRMED", "READY", "SHIPPED", "DELIVERED"].includes(order.status) ? "كمّل التجهيز" : "ابدأ التجهيز"} />
              </button>
            </form>
          ) : null}
        </div>
      ) : null}

      {/* the money, as the customer sees it: lines, one delivery line for the platform, total */}
      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="flex items-center justify-between text-[13px] font-semibold text-muted">
          <T ar="المنتجات" /> <span className="num"><Price p={order.subtotal} /></span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[13px] font-semibold text-muted">
          <span><T ar="التوصيل — خط المنصة" /></span> <span className="num"><Price p={order.deliveryFee} /></span>
        </div>
        {isAdmin && commission > 0 ? (
          <div className="mt-1 flex items-center justify-between text-[13px] font-semibold text-muted">
            <T ar="عمولة المنصة على الطلب" /> <span className="num"><Price p={commission} /></span>
          </div>
        ) : null}
        <div className="mt-1.5 flex items-center justify-between border-t border-line pt-1.5 text-[13px] font-extrabold">
          <T ar="الإجمالي" /> <span className="num"><Price p={order.total} /></span>
        </div>
      </div>

      {/* one timeline for everyone: what happened, when, and who did it */}
      <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
        <div className="text-[13px] font-bold"><T ar="الخط الزمني" /></div>
        <div className="mt-2 space-y-2">
          {order.events.map((ev) => (
            <div key={ev.id} className="flex gap-2">
              <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-rose" />
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-bold">
                  {en ? EVENT_LABEL[ev.kind]?.en ?? ev.kind : EVENT_LABEL[ev.kind]?.ar ?? ev.kind}
                </div>
                <div className="num text-[12px] font-semibold text-muted">
                  {longDate(ev.at, tz)} · {clock(ev.at, tz)} · {en ? ACTOR_LABEL[ev.actor]?.en ?? ev.actor : ACTOR_LABEL[ev.actor]?.ar ?? ev.actor}
                </div>
                {ev.note ? <div className="mt-0.5 text-[12px] font-semibold text-soft">{ev.note}</div> : null}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* the customer can still stop it herself until it leaves the seller's hands */}
      {isCustomer && CUSTOMER_CANCELABLE.includes(order.status) ? (
        <CancelOrder id={order.id} />
      ) : null}

      {isAdmin ? (
        <div className="mx-[22px] mt-3 rounded-2xl bg-card p-3 shadow-soft">
          {order.status === "AWAITING_PAYMENT" ? (
            <form action={confirmInstapayPayment}>
              <input type="hidden" name="orderId" value={order.id} />
              <button className="h-9 w-full rounded-xl bg-rose text-[13px] font-bold text-white"><T ar="أكدت وصول التحويل" /></button>
            </form>
          ) : null}
          {order.status !== "CANCELLED" && order.status !== "DELIVERED" && order.status !== "EXPIRED" ? (
            <form action={cancelOrderByAdmin} className="mt-1.5 flex gap-1.5">
              <input type="hidden" name="orderId" value={order.id} />
              <input name="reason" placeholder="سبب الإلغاء" className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-card px-2 text-[13px] font-semibold outline-none focus:border-rose" />
              <button className="h-9 shrink-0 rounded-xl border border-line bg-card px-2.5 text-[13px] font-bold text-danger"><T ar="إلغاء" /></button>
            </form>
          ) : null}
        </div>
      ) : null}

      <div className="mx-[22px] mt-3 flex gap-1.5">
        <Link href={`/order/${order.id}/receipt`} className="flex h-10 flex-1 items-center justify-center rounded-xl bg-rose text-[13px] font-bold text-white">
          <T ar="الإيصال" />
        </Link>
        <Link href={back} className="flex h-10 flex-1 items-center justify-center rounded-xl border border-line bg-card text-[13px] font-bold text-ink">
          <T ar="رجوع للطلبات" />
        </Link>
      </div>
    </div>
  );
}
