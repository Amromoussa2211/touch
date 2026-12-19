import Link from "next/link";
import { Photo } from "@/components/photo";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/session";
import { ownerSalon } from "@/lib/queries";
import { db } from "@/lib/db";
import { T } from "@/components/t";
import { pick } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { Pill } from "@/components/ui";
import { Price } from "@/components/l10n";
import { CATEGORY_LABEL } from "@/lib/shop";
import { DeleteProduct } from "@/components/delete-product";
import { IconChevron, IconStore } from "@/components/icons";
import { PhotoReviewChip, PhotoReviewNote } from "@/components/photo-review-note";
import { photoReviewStates } from "@/lib/photo-review";

export const dynamic = "force-dynamic";

export default async function OwnerProducts() {
  const locale = await getLocale();
  const user = await requireOwner();
  const salon = await ownerSalon(user.id);
  if (!salon) redirect("/welcome");
  const [products, openOrders] = await Promise.all([
    db.product.findMany({ where: { salonId: salon.id }, orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }] }),
    db.order.count({ where: { salonId: salon.id, status: { in: ["PENDING", "CONFIRMED", "READY"] } } }),
  ]);
  // a product photo she just uploaded is on this screen, and this is where she reads
  // whether it is waiting for review, published, or turned down and why
  const photoStates = await photoReviewStates(products.map((p) => p.image));
  const live = products.filter((p) => p.isActive).length;
  const out = products.filter((p) => p.stock <= 0).length;

  return (
    <>
      <div className="px-[22px] pt-5">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="font-kufi text-[19px] font-bold"><T ar="المتجر" /></h1>
            <div className="mt-1 text-[13px] font-semibold text-muted">
              <span className="num">{products.length}</span> <T ar="منتج ·" /> <span className="num">{live}</span> <T ar="ظاهر ·" />{" "}
              <span className="num">{out}</span> <T ar="خلص مخزونه" />
            </div>
          </div>
          <Link href="/owner/products/new" className="flex h-[36px] items-center gap-1 rounded-xl grad-rose px-3 text-[13px] font-bold text-white">
            <span className="text-[15px] leading-none">+</span> <T ar="منتج" />
          </Link>
        </div>

        <div className="mt-3 flex gap-1.5">
          <Pill tone="rose"><T ar="منتجاتي" /></Pill>
          <Link href="/owner/orders" className="flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-[13px] font-bold text-muted shadow-soft">
            <T ar="الطلبات" /> <span className="num">{openOrders}</span>
          </Link>
        </div>
      </div>

      {products.length === 0 ? (
        <div className="mx-[22px] mt-4 rounded-2xl bg-card p-4 text-center shadow-soft">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-blush text-rosedeep"><IconStore size={18} /></div>
          <div className="mt-2 text-[14px] font-bold"><T ar="لسه مفيش منتجات" /></div>
          <div className="mt-1 text-[13px] font-semibold text-muted"><T ar="ضيفي أول منتج ويظهر للعميلات في صفحة صالونك." /></div>
        </div>
      ) : (
        <div className="mt-3 space-y-1.5 px-[22px]">
          <PhotoReviewNote
            className=""
            items={products.map((p) => ({ image: p.image, label: pick(locale, p.name, p.nameEn), state: photoStates.get(p.image) }))}
          />
          {products.map((p) => (
            <div key={p.id} className="flex items-center gap-2.5 rounded-2xl bg-card p-2.5 shadow-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <Photo src={p.image} width={56} height={56} className="shrink-0 rounded-xl object-cover" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-bold">{pick(locale, p.name, p.nameEn)}</div>
                <div className="num mt-0.5 truncate text-[13px] font-semibold text-muted">
                  <Price p={p.price} /> · <T ar={CATEGORY_LABEL[p.category].ar} />
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1">
                  <PhotoReviewChip state={photoStates.get(p.image)} />
                  {p.stock <= 0 ? (
                    <Pill tone="red"><T ar="غير متوفر" /></Pill>
                  ) : (
                    <Pill tone="green"><span className="num">{p.stock}</span> <T ar="متاح" /></Pill>
                  )}
                  {!p.isActive ? <Pill tone="grey"><T ar="مخفي" /></Pill> : null}
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Link href={`/owner/products/${p.id}`} className="flex h-[30px] items-center gap-1 rounded-lg bg-blush px-2 text-[13px] font-bold text-rosedeep">
                  <T ar="تعديل" /> <IconChevron size={10} />
                </Link>
                <DeleteProduct id={p.id} name={p.name} />
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
