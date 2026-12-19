import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/session";
import { formatEGP } from "@/lib/money";
import { longDate, clock } from "@/lib/format";
import { ReceiptMark, type ReceiptState } from "@/components/receipt-mark";
import { PAYMENT_METHOD_LABEL, isTouchOrder, shopStatusLabel } from "@/lib/shop";

export const dynamic = "force-dynamic";

/**
 * The receipt for one shop order, in the same shape as the booking receipt.
 *
 * It is a record, not a claim: it says what was bought, from which seller, how it is
 * paid, and what the order is worth right now. It is written the moment the order is
 * placed, so a cash order has a receipt before the money exists — the "paid" line
 * only lights up when the money is actually recorded.
 */
export default async function OrderReceipt({ params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const { id } = await params;

  const order = await db.order.findUnique({
    where: { id },
    include: {
      customer: { select: { id: true, name: true } },
      items: true,
      sellers: { include: { salon: { select: { name: true, nameEn: true, ownerId: true } } } },
    },
  });
  if (!order) notFound();

  const isCustomer = order.customerId === user.id;
  const isSeller = order.sellers.some((s) => s.salon?.ownerId === user.id);
  if (!isCustomer && !isSeller && user.role !== "SUPER_ADMIN") notFound();

  const paid = !!order.paidAt;
  const collected = order.sellers.length > 0 && order.sellers.every((s) => !!s.codCollectedAt);
  // the header answers the question the customer is asking: did this finish, or not?
  // a Touch order is not waiting for a seller: the receipt says what is actually happening
  const statusLabel = shopStatusLabel(order.status, isTouchOrder(order.sellers, order.items.some((i) => !i.salonId)));
  const mark: ReceiptState =
    order.status === "DELIVERED" || order.status === "CONFIRMED" || order.status === "READY" || order.status === "SHIPPED"
      ? "done"
      : order.status === "CANCELLED" || order.status === "EXPIRED"
        ? "cancelled"
        : "waiting";
  // Touch's own products have no salon behind them, so its own name is the seller
  const sellers = order.sellers.map((s) => s.salon?.name ?? "Touch").join(" · ") || "Touch";
  // a cancelled order charged nothing: the amount stops being the headline and the
  // payment line stops promising a collection that will not happen
  const dead = mark === "cancelled";
  const itemsLine = order.items.map((i) => `${i.name} ×${i.qty}`).join(" · ");

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] bg-[#FAF8FF] px-[18px] pb-10 pt-4 text-[#3A2229]">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#6D3FD6] text-[15px] font-extrabold text-[#FAF8FF]">T</span>
          <span className="text-[17px] font-extrabold">Touch</span>
          <span className="text-[11px] font-bold text-[#6D3FD6]/85">لمسة</span>
        </div>
        <span className="rounded-full bg-[#EDE7FE] px-2.5 py-1 text-[10px] font-bold text-[#6B5158]">إيصال طلب · Order receipt</span>
      </div>

      <div className="mt-3 rounded-[18px] border border-[#EDE7FE] bg-white px-4 py-5 text-center shadow-[0_10px_26px_-14px_rgba(58,24,32,.35)]">
        <ReceiptMark state={mark} />
        <div className="mt-2 text-[18px] font-extrabold">{statusLabel.ar}</div>
        <div className="mt-0.5 text-[11px] font-semibold text-[#6B5158]">{statusLabel.en} · {order.number}</div>
        <div className={`mt-3 flex items-baseline justify-center gap-1.5 ${dead ? "text-[#6B5158]" : "text-[#6D3FD6]"}`}>
          <b className={`num font-extrabold leading-none ${dead ? "text-[20px] line-through" : "text-[34px]"}`}>{formatEGP(order.total).replace(/\s*ج\.م/, "")}</b>
          <span className="text-[13px] font-extrabold">ج.م <i className="not-italic text-[10px] font-semibold text-[#5E4B52]">EGP</i></span>
        </div>
        {dead ? (
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#F3EDEA] px-2.5 py-1 text-[11px] font-bold text-[#6B5158]">
            <i className="inline-block h-1.5 w-1.5 rounded-full bg-[#B42318]" />
            اتلغى — مفيش مبلغ اتخصم · Cancelled, nothing was charged
          </div>
        ) : (
        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#E7F5EC] px-2.5 py-1 text-[11px] font-bold text-[#0F6B3B]">
          <i className="inline-block h-1.5 w-1.5 rounded-full bg-[#12864A]" />
          {paid
            ? "الدفع اتأكد · Payment confirmed"
            : collected
              ? "الكاش اتحصل عند التسليم · Cash collected"
              : order.paymentMethod === "COD"
                ? "كاش عند الاستلام · Cash on delivery"
                : "مستني تأكيد التحويل · Transfer pending"}
        </div>
        )}
      </div>

      <div className="mt-3 rounded-[16px] border border-[#EDE7FE] bg-white px-3.5 py-1 shadow-[0_6px_18px_-14px_rgba(58,24,32,.3)]">
        {[
          { k: "البائع", ke: "Seller", v: sellers },
          { k: "الطلب", ke: "Items", v: itemsLine },
          { k: "التاريخ", ke: "Date", v: `${longDate(order.createdAt, "Africa/Cairo")} · ${clock(order.createdAt, "Africa/Cairo")}` },
          { k: "طريقة الدفع", ke: "Payment", v: PAYMENT_METHOD_LABEL[order.paymentMethod].ar },
          { k: "التوصيل", ke: "Delivery", v: order.fulfillment === "PICKUP" ? "استلام من الفرع" : order.address || "—" },
          { k: "العميلة", ke: "Customer", v: order.customer.name },
          { k: "حالة الطلب", ke: "Status", v: statusLabel.ar },
          { k: "رقم الطلب", ke: "Order ref", v: order.number },
        ].map((row) => (
          <div key={row.ke} className="flex items-center justify-between gap-3 border-b border-dashed border-[rgba(58,34,41,.09)] py-2 last:border-b-0">
            <span className="whitespace-nowrap text-[11px] font-semibold text-[#6B5158]">
              {row.k}
              <em className="mt-0.5 block text-[9px] not-italic text-[#5E4B52]" dir="ltr">{row.ke}</em>
            </span>
            <span className="text-right text-[12px] font-bold text-[#3A2229]">{row.v}</span>
          </div>
        ))}
      </div>

      <div className="mt-3 rounded-[16px] border border-[#EDE7FE] bg-white px-3.5 py-2">
        {order.items.map((it) => (
          <div key={it.id} className="flex items-center justify-between gap-2 border-b border-dashed border-[rgba(58,34,41,.09)] py-1.5 text-[12px] last:border-b-0">
            <span className="truncate">{it.name} <span className="num text-[#6B5158]">×{it.qty}</span></span>
            <span className="num font-bold">{formatEGP(it.price * it.qty)}</span>
          </div>
        ))}
        <div className="flex items-center justify-between gap-2 py-1.5 text-[12px] text-[#6B5158]">
          <span>التوصيل — خط المنصة · Delivery</span>
          <span className="num font-bold">{formatEGP(order.deliveryFee)}</span>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-[rgba(58,34,41,.12)] pt-1.5 text-[13px] font-extrabold">
          <span>الإجمالي · Total</span>
          <span className="num">{formatEGP(order.total)}</span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 rounded-[14px] bg-[#6D3FD6] px-3 py-2 text-white">
        <span className="text-[10px] font-semibold text-white/90">
          الإيصال كامل على صفحة الطلب
          <em className="block text-[9px] not-italic text-white/85" dir="ltr">Full order page</em>
        </span>
        <span className="mono text-[10px] font-extrabold text-white" dir="ltr">{order.number}</span>
      </div>

      <p className="mt-3 rounded-[14px] bg-[#EDE7FE] px-3 py-2 text-center text-[10px] font-semibold leading-relaxed text-[#6B5158]">
        {dead ? (
          <>
            الطلب ده اتلغى — مفيش أي مبلغ اتخصم منك، ولو كنت دفعتي حاجة بترجعلك.
            <em className="mt-0.5 block text-[9px] not-italic text-[#5E4B52]" dir="ltr">This order was cancelled. Nothing was charged, and any payment made is returned.</em>
          </>
        ) : (
          <>
            الدفع كاش بيتحصل عند التسليم، والتحويل على إنستا باي بيتأكد من المنصة.
            <em className="mt-0.5 block text-[9px] not-italic text-[#5E4B52]" dir="ltr">Cash is collected on delivery; InstaPay transfers are confirmed by Touch.</em>
          </>
        )}
      </p>

      <div className="mt-4 text-center">
        <Link href={`/order/${order.id}`} className="inline-flex h-10 items-center rounded-xl bg-[#6D3FD6] px-4 text-[12px] font-bold text-[#FAF8FF]">
          صفحة الطلب · Order page
        </Link>
      </div>
    </div>
  );
}
