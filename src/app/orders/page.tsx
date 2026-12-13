import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { CustomerNav, Shell } from "@/components/nav";
import { customerPendingCount } from "@/lib/queries";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import { ORDER_STATUS_LABEL } from "@/lib/shop";
import { getLocale } from "@/lib/locale";

export const dynamic = "force-dynamic";

const TONE: Record<string, string> = {
  PENDING: "bg-warnsoft text-[#5A3A0B]",
  CONFIRMED: "bg-blush2 text-ink2",
  READY: "bg-blush2 text-ink2",
  DELIVERED: "bg-oksoft text-ok",
  CANCELLED: "bg-dangersoft text-danger",
};

export default async function Orders({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const { new: justPlaced } = await searchParams;
  const locale = await getLocale();
  const pending = await customerPendingCount(user.id);
  const orders = await db.order.findMany({
    where: { customerId: user.id },
    include: { items: { include: { product: { select: { nameEn: true } } } }, salon: { select: { name: true, nameEn: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <div className="px-[22px] pt-4">
        <h1 className="font-kufi text-[19px] font-bold text-ink"><T ar="طلباتي" /></h1>
        <p className="num mt-1 text-[13px] font-semibold text-muted">
          {orders.length} <T ar="طلب" />
        </p>
      </div>

      {justPlaced ? (
        <div className="mx-[22px] mt-3 rounded-2xl bg-oksoft p-3">
          <p className="text-[13px] font-bold text-ok">
            <T ar="طلبك اتسجل — رقم" /> <span className="num">{justPlaced}</span>
          </p>
          <p className="mt-1 text-[13px] font-semibold text-ok/90">
            <T ar="هيتواصل معاك الصالون لتأكيد التسليم، والدفع كاش عند الاستلام." />
          </p>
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
          {orders.map((o) => (
            <div key={o.id} className="rounded-2xl bg-card p-3 shadow-soft">
              <div className="flex items-center justify-between">
                <span className="num text-[13px] font-bold text-ink">{o.number}</span>
                <span className={`rounded-full px-2.5 py-1 text-[13px] font-bold ${TONE[o.status] ?? "bg-blush2 text-ink2"}`}>
                  {locale === "en" ? ORDER_STATUS_LABEL[o.status].en : ORDER_STATUS_LABEL[o.status].ar}
                </span>
              </div>
              <div className="mt-1 text-[13px] font-semibold text-muted">
                {o.fulfillment === "DELIVERY" ? <T ar="توصيل للعنوان" /> : <T ar="استلام من الصالون" />}
                {o.salon ? <> · {locale === "en" && o.salon.nameEn ? o.salon.nameEn : o.salon.name}</> : null}
              </div>
              <div className="mt-2 space-y-1">
                {o.items.map((i) => (
                  <div key={i.id} className="flex items-center justify-between text-[13px] font-semibold text-ink2">
                    <span className="truncate">{locale === "en" && i.product?.nameEn ? i.product.nameEn : i.name} × {i.qty}</span>
                    <span className="font-bold text-ink"><Price p={i.price * i.qty} /></span>
                  </div>
                ))}
              </div>
              <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-[13px] font-bold text-ink">
                <span><T ar="الإجمالي (كاش)" /></span>
                <span><Price p={o.total} /></span>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="h-24" />
    </Shell>
  );
}
