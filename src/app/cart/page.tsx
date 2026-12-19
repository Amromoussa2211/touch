import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { CustomerNav, Shell } from "@/components/nav";
import { customerPendingCount } from "@/lib/queries";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import { CartRow } from "@/components/cart-row";
import { getMoney } from "@/lib/money-settings";

export const dynamic = "force-dynamic";

export default async function Cart() {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const pending = await customerPendingCount(user.id);
  const money = await getMoney();
  const cart = await db.cart.findUnique({
    where: { userId: user.id },
    include: { items: { include: { product: true }, orderBy: { id: "asc" } } },
  });
  const items = cart?.items ?? [];
  const subtotal = items.reduce((n, i) => n + i.product.price * i.qty, 0);

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <div className="px-[22px] pt-4">
        <h1 className="font-kufi text-[19px] font-bold text-ink"><T ar="السلة" /></h1>
        <p className="num mt-1 text-[13px] font-semibold text-muted">
          {items.length} <T ar="منتج" />
        </p>
      </div>

      {items.length === 0 ? (
        <div className="mx-[22px] mt-6 rounded-2xl bg-card p-5 text-center shadow-soft">
          <div className="text-[26px]">🛍️</div>
          <p className="mt-2 text-[13px] font-bold text-ink"><T ar="السلة فاضية" /></p>
          <p className="mt-1 text-[13px] font-semibold text-muted"><T ar="اختاري حاجة من المتجر وهيظهر هنا." /></p>
          <Link href="/shop" className="mt-3 inline-block rounded-xl grad-rose px-4 py-2.5 text-[13px] font-bold text-white">
            <T ar="افتحي المتجر" />
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-3 space-y-2 px-[22px]">
            {items.map((i) => (
              <CartRow
                key={i.id}
                item={{ id: i.id, qty: i.qty, product: { id: i.product.id, name: i.product.name, nameEn: i.product.nameEn, price: i.product.price, stock: i.product.stock, image: i.product.image } }}
              />
            ))}
          </div>

          <div className="mx-[22px] mt-4 rounded-2xl bg-card p-3 shadow-soft">
            <div className="flex items-center justify-between text-[13px] font-semibold text-ink2">
              <span><T ar="إجمالي المنتجات" /></span>
              <span className="font-bold text-ink"><Price p={subtotal} /></span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[13px] font-semibold text-ink2">
              <span><T ar="التوصيل (لو اخترتي توصيل)" /></span>
              <span className="font-bold text-ink"><Price p={money.deliveryFee} /></span>
            </div>
            <p className="mt-2 text-[13px] font-semibold text-muted"><T ar="الدفع كاش عند الاستلام أو تحويل إنستا باي — بتختاري في آخر خطوة." /></p>
          </div>

          <div className="mx-[22px] mt-4">
            <Link href="/checkout" className="grad-rose flex h-[52px] w-full items-center justify-center rounded-2xl font-kufi text-[14.5px] font-bold text-white shadow-[0_12px_24px_-12px_rgba(109,63,214,.85)]">
              <T ar="كمّلي الطلب" />
            </Link>
          </div>
        </>
      )}
      <div className="h-24" />
    </Shell>
  );
}
