import Link from "next/link";
import { db } from "@/lib/db";
import { T } from "@/components/t";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { Price } from "@/components/l10n";
import { CATEGORY_LABEL } from "@/lib/shop";
import { DeleteProduct } from "@/components/delete-product";

export const dynamic = "force-dynamic";

export default async function AdminProducts() {
  const locale = await getLocale();
  const [products, orders] = await Promise.all([
    db.product.findMany({ orderBy: [{ createdAt: "desc" }], include: { salon: { select: { name: true } } }, take: 200 }),
    db.order.count({ where: { status: { in: ["PENDING", "CONFIRMED", "READY"] } } }),
  ]);
  const live = products.filter((p) => p.isActive).length;
  const out = products.filter((p) => p.stock <= 0).length;

  return (
    <div className="pb-4">
      <div className="flex items-start justify-between px-[22px] pt-5">
        <div>
          <h1 className="font-kufi text-[19px] font-bold"><T ar="متجر المنصة" /></h1>
          <div className="num mt-1 text-[13px] font-semibold text-white/45">
            {products.length} <T ar="منتج ·" /> {live} <T ar="ظاهر ·" /> {out} <T ar="خلص مخزونه" />
          </div>
        </div>
        <Link href="/admin/products/new" className="flex h-[36px] items-center gap-1 rounded-xl grad-rose px-3 text-[13px] font-bold text-white">
          <span className="text-[15px] leading-none">+</span> <T ar="منتج" />
        </Link>
      </div>

      <div className="mt-3 flex gap-1.5 px-[22px]">
        <span className="rounded-full bg-white/15 px-3 py-1.5 text-[13px] font-bold text-white"><T ar="المنتجات" /></span>
        <Link href="/admin/orders" className="flex items-center gap-1.5 rounded-full bg-white/[.07] px-3 py-1.5 text-[13px] font-bold text-white/60">
          <T ar="الطلبات" /> <span className="num">{orders}</span>
        </Link>
      </div>

      <div className="mt-3 space-y-1.5 px-[22px]">
        {products.map((p) => (
          <div key={p.id} className="flex items-center gap-2.5 rounded-2xl bg-white/[.07] p-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.image} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover" />
            <div className="min-w-0 flex-1">
              <div className="text-[13px] leading-tight font-bold">{pick(locale, p.name, p.nameEn)}</div>
              <div className="num mt-0.5 truncate text-[13px] font-semibold text-white/45">
                <Price p={p.price} /> · <T ar={CATEGORY_LABEL[p.category].ar} /> · {p.salon ? p.salon.name : <T ar="منتج المنصة" />}
              </div>
              <div className="num mt-0.5 truncate text-[13px] font-bold">
                <span className={p.stock <= 0 ? "text-dangeron" : "text-[#7FD8A0]"}>{p.stock <= 0 ? <T ar="غير متوفر" /> : <><T ar="متاح" /> {p.stock}</>}</span>
                {!p.isActive ? <span className="text-white/40"> · <T ar="مخفي" /></span> : null}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <Link href={`/admin/products/${p.id}`} className="flex h-[30px] items-center rounded-lg bg-white/15 px-2 text-[13px] font-bold text-white">
                <T ar="تعديل" />
              </Link>
              <DeleteProduct id={p.id} name={p.name} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
