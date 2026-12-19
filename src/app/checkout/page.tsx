import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { CustomerNav, Shell } from "@/components/nav";
import { customerPendingCount } from "@/lib/queries";
import { T } from "@/components/t";
import { CheckoutForm } from "./checkout-form";
import { CONFIG } from "@/lib/config";
import { getMoney } from "@/lib/money-settings";

export const dynamic = "force-dynamic";

export default async function Checkout() {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const pending = await customerPendingCount(user.id);
  const money = await getMoney();
  const cart = await db.cart.findUnique({
    where: { userId: user.id },
    include: { items: { include: { product: true } } },
  });
  const items = cart?.items ?? [];
  if (!items.length) redirect("/cart");
  const subtotal = items.reduce((n, i) => n + i.product.price * i.qty, 0);

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <div className="px-[22px] pt-4">
        <div className="flex items-center justify-between">
          <h1 className="font-kufi text-[19px] font-bold text-ink"><T ar="إتمام الطلب" /></h1>
          <Link href="/cart" className="rounded-xl bg-blush px-3 py-2 text-[13px] font-bold text-ink2"><T ar="السلة" /></Link>
        </div>
      </div>
      <CheckoutForm
        subtotal={subtotal}
        deliveryFee={money.deliveryFee}
        district={user.district ?? ""}
        phone={user.phone}
        instapayUrl={CONFIG.shopInstapayUrl}
        items={items.map((i) => ({ id: i.id, name: i.product.name, qty: i.qty, price: i.product.price }))}
      />
      <div className="h-24" />
    </Shell>
  );
}
