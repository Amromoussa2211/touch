import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { CustomerNav, Shell } from "@/components/nav";
import { customerPendingCount } from "@/lib/queries";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import { CUSTOMER_CANCELABLE, PAYMENT_METHOD_LABEL, isTouchOrder, shopStatusLabel } from "@/lib/shop";
import { CONFIG } from "@/lib/config";
import Image from "next/image";
import { getLocale } from "@/lib/locale";
import { CancelOrder } from "@/components/cancel-order";

export const dynamic = "force-dynamic";

const TONE: Record<string, string> = {
  AWAITING_PAYMENT: "bg-warnsoft text-ink",
  PENDING: "bg-warnsoft text-ink",
  PAID: "bg-oksoft text-ok",
  CONFIRMED: "bg-blush2 text-ink2",
  READY: "bg-blush2 text-ink2",
  SHIPPED: "bg-blush2 text-ink2",
  DELIVERED: "bg-oksoft text-ok",
  CANCELLED: "bg-dangersoft text-danger",
  EXPIRED: "bg-dangersoft text-danger",
};

export default async function Orders({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const { new: justPlaced } = await searchParams;
  const locale = await getLocale();
  const pending = await customerPendingCount(user.id);
  const orders = await db.order.findMany({
    where: { customerId: user.id },
    include: {
      items: { include: { product: { select: { nameEn: true } } } },
      sellers: { include: { salon: { select: { name: true, nameEn: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });
  // the order she just placed decides what the banner says: a cash order is placed,
  // an InstaPay order is waiting for a transfer nobody has confirmed yet
  const justNow = justPlaced ? orders.find((o) => o.number === justPlaced) : undefined;
  const justNowInstapay = justNow?.paymentMethod === "INSTAPAY";

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <div className="px-[22px] pt-4">
        <h1 className="font-kufi text-[19px] font-bold text-ink"><T ar="طلباتي" /></h1>
        <p className="num mt-1 text-[13px] font-semibold text-muted">
          {orders.length} <T ar="طلب" />
        </p>
      </div>

      {justPlaced ? (
        <div className={`mx-[22px] mt-3 rounded-2xl border-s-[3px] p-3 ${justNowInstapay ? "border-warn bg-warnsoft" : "border-ok bg-oksoft"}`}>
          <p className={`text-[13px] font-bold ${justNowInstapay ? "text-ink" : "text-ok"}`}>
            <T ar="طلبك اتسجل — رقم" /> <span className="num">{justPlaced}</span>
          </p>
          <p className={`mt-1 text-[13px] font-semibold ${justNowInstapay ? "text-ink2" : "text-ok/90"}`}>
            {justNowInstapay ? (
              <T ar="الطلب مستني تحويلك على إنستا باي. مش متأكد لحد ما نتأكد إن الفلوس وصلت، وبعدها بنشحنه ونبلغك." />
            ) : (
              <T ar="البائع بياخد موافقة على طلبك الأول، وبعدها بيجهزه والدفع كاش عند الاستلام." />
            )}
          </p>
          {justNowInstapay ? (
            <a
              href={CONFIG.shopInstapayUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="ادفعي بإنستا باي · Pay with InstaPay"
              className="mt-2 flex h-[42px] items-center justify-center rounded-lg bg-white px-4 shadow-[0_6px_14px_-8px_rgba(58,24,32,.45)]"
            >
              <Image src="/instapay.png" alt="InstaPay" width={340} height={57} className="h-[20px] w-auto" />
            </a>
          ) : null}
        </div>
      ) : null}

      {orders.length === 0 ? (
        <div className="mx-[22px] mt-6 rounded-2xl bg-card p-5 text-center shadow-soft">
          <p className="text-[13px] font-bold text-ink"><T ar="لسه مفيش طلبات." /></p>
          <Link href="/shop" className="mt-3 inline-block rounded-xl grad-rose px-4 py-2.5 text-[13px] font-bold text-white">
            <T ar="افتحي المتجر" />
          </Link>
        </div>
      ) : (
        <div className="mt-3 space-y-2 px-[22px]">
          {orders.map((o) => {
            // one order, every seller in it: her screen shows the whole thing at once
            const groups = o.sellers.map((s) => ({
              key: s.id,
              // Touch is a seller too: its own products carry no salon name
              name: s.salon ? (locale === "en" && s.salon.nameEn ? s.salon.nameEn : s.salon.name) : locale === "en" ? "Touch" : "Touch · المنصة",
              status: s.status,
              touch: !s.salonId,
              items: o.items.filter((i) => i.salonId === s.salonId),
            }));
            const platformItems = o.items.filter((i) => !i.salonId);
            // an order placed before Touch could fulfil its own products has no part for
            // them: it still shows, under Touch, instead of vanishing from her list
            if (platformItems.length && !o.sellers.some((s) => !s.salonId)) {
              groups.push({ key: "touch", name: locale === "en" ? "Touch" : "Touch · المنصة", status: o.status, touch: true, items: platformItems });
            }
            const statusLabel = shopStatusLabel(o.status, isTouchOrder(o.sellers, platformItems.length > 0));
            return (
              <div key={o.id} className="rounded-2xl bg-card p-3 shadow-soft">
                <div className="flex items-center justify-between">
                  <Link href={`/order/${o.id}`} className="num text-[13px] font-bold text-ink underline decoration-line">{o.number}</Link>
                  <span className={`rounded-full px-2.5 py-1 text-[13px] font-bold ${TONE[o.status] ?? "bg-blush2 text-ink2"}`}>
                    {locale === "en" ? statusLabel.en : statusLabel.ar}
                  </span>
                </div>
                <div className="mt-1 text-[13px] font-semibold text-muted">
                  {o.fulfillment === "DELIVERY" ? <T ar="توصيل للعنوان" /> : <T ar="استلام من البائع" />}
                  {groups.length > 1 ? (
                    <span> · <T ar="من" /> {groups.length} {groups.every((g) => !g.touch) ? <T ar="صالونات" /> : <T ar="بائعين" />}</span>
                  ) : null}
                  <> · {locale === "en" ? PAYMENT_METHOD_LABEL[o.paymentMethod].en : PAYMENT_METHOD_LABEL[o.paymentMethod].ar}</>
                </div>
                {o.status === "AWAITING_PAYMENT" ? (
                  <div className="mt-1 rounded-xl border-s-[3px] border-warn bg-warnsoft px-2.5 py-2 text-[13px] font-semibold text-ink">
                    <T ar="الطلب مستني تأكيد تحويل الإنستا باي — مش متأكد لحد ما الفلوس توصل." />
                  </div>
                ) : null}
                {o.status === "AWAITING_PAYMENT" && o.paymentMethod === "INSTAPAY" ? (
                  <a
                    href={CONFIG.shopInstapayUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="ادفعي بإنستا باي · Pay with InstaPay"
                    className="mt-1.5 flex h-[40px] items-center justify-center rounded-xl bg-white px-4 shadow-[0_6px_14px_-8px_rgba(58,24,32,.45)]"
                  >
                    <Image src="/instapay.png" alt="InstaPay" width={340} height={57} className="h-[19px] w-auto" />
                  </a>
                ) : null}
                {o.status === "EXPIRED" ? (
                  <div className="mt-1 rounded-xl border-s-[3px] border-danger bg-dangersoft px-2.5 py-2 text-[13px] font-semibold text-danger">
                    <T ar="الطلب اتقفل لأن التحويل مجاش في المدة، والكميات رجعت للمخزون." />
                  </div>
                ) : null}

                {groups.map((g) => (
                  <div key={g.key} className="mt-2">
                    <div className="flex items-center justify-between text-[12px] font-bold text-muted">
                      <span className="truncate">{g.name}</span>
                      {/* one seller's state is the order's state, and the card already carries it:
                          printed twice on every card it read as two different things. A split
                          order still shows each seller's own state, because they can differ */}
                      {groups.length > 1 ? (
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${TONE[g.status] ?? "bg-blush2 text-ink2"}`}>
                          {locale === "en" ? shopStatusLabel(g.status, g.touch).en : shopStatusLabel(g.status, g.touch).ar}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 space-y-1">
                      {g.items.map((i) => (
                        <div key={i.id} className="flex items-center justify-between text-[13px] font-semibold text-ink2">
                          <span className="truncate">{locale === "en" && i.product?.nameEn ? i.product.nameEn : i.name} × {i.qty}</span>
                          <span className="font-bold text-ink"><Price p={i.price * i.qty} /></span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-[13px] font-bold text-ink">
                  <span>
                    <T ar="الإجمالي" />
                    {o.paymentMethod === "COD" ? <span className="font-semibold text-muted"> · <T ar="كاش عند الاستلام" /></span> : null}
                  </span>
                  <span><Price p={o.total} /></span>
                </div>

                <div className="mt-2 flex gap-1.5">
                  <Link href={`/order/${o.id}`} className="flex h-9 flex-1 items-center justify-center rounded-xl border border-line bg-card text-[12px] font-bold text-ink">
                    <T ar="تفاصيل الطلب" />
                  </Link>
                  <Link href={`/order/${o.id}/receipt`} className="flex h-9 flex-1 items-center justify-center rounded-xl border border-line bg-card text-[12px] font-bold text-ink">
                    <T ar="الإيصال" />
                  </Link>
                </div>
                {CUSTOMER_CANCELABLE.includes(o.status) ? (
                  // the same control the order page uses, folded away until she asks for it: an
                  // open reason box and a red button on every card was a form she never chose
                  <div className="mt-1.5">
                    <CancelOrder id={o.id} collapsed inline />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
      <div className="h-24" />
    </Shell>
  );
}
