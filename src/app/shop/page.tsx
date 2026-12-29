import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { CustomerNav, Shell } from "@/components/nav";
import { customerPendingCount, hiddenImageUrls } from "@/lib/queries";
import { T } from "@/components/t";
import { translate } from "@/lib/i18n";
import { Price } from "@/components/l10n";
import { type ProductCategoryName } from "@/lib/shop";
import { CATEGORY_LABEL, PRODUCT_CATEGORIES } from "@/lib/shop";
import { getLocale } from "@/lib/locale";
import { Photo } from "@/components/photo";
import { IconBack } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function Shop({ searchParams }: { searchParams: Promise<{ cat?: string; salon?: string; source?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const { cat, salon, source } = await searchParams;
  const locale = await getLocale();
  const pending = await customerPendingCount(user.id);

  const seller = salon ? await db.salon.findUnique({ where: { slug: salon }, select: { id: true, name: true, nameEn: true } }) : null;
  // the shop is the platform store: products Touch itself sells. A salon's or stylist's own
  // products live on her page (and in her own store view /shop?salon=slug).
  const view: "platform" | "salons" = !seller && source === "salons" ? "salons" : "platform";
  const where = {
    isActive: true,
    ...(cat && PRODUCT_CATEGORIES.includes(cat as ProductCategoryName) ? { category: cat as ProductCategoryName } : {}),
    ...(seller ? { salonId: seller.id } : view === "salons" ? { salonId: { not: null } } : { salonId: null }),
  };
  const rows = await db.product.findMany({
    where,
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { salon: { select: { name: true, nameEn: true } } },
  });
  // wigs stay available but never lead the shop
  const products = [...rows].sort((a, b) => Number(a.category === "WIGS") - Number(b.category === "WIGS"));

  const hidden = await hiddenImageUrls(products.map((p) => p.image));
  const label = (p: (typeof products)[number]) => (locale === "en" && p.nameEn ? p.nameEn : p.name);
  const catAr = (c: ProductCategoryName) => CATEGORY_LABEL[c].ar;
  const catLabel = (c: ProductCategoryName) => (locale === "en" ? CATEGORY_LABEL[c].en : CATEGORY_LABEL[c].ar);

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <div className="px-[22px] pt-4">
        {seller ? (
          <div className="mb-2 flex items-center gap-2.5">
            {/* the way back to the salon this store belongs to: the page is reached from her page, not from the shop tab */}
            <Link
              href={`/salon/${salon}`}
              aria-label={translate(locale, "رجوع للصالون")}
              className="flex tap44 h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card shadow-soft"
            >
              <IconBack size={15} />
            </Link>
            <Link href={`/salon/${salon}`} className="truncate text-[13px] font-semibold text-muted">
              <T ar="رجوع لصفحة الصالون" />
            </Link>
          </div>
        ) : null}
        <h1 className="font-kufi text-[19px] font-bold text-ink">
          {seller ? <>{locale === "en" && seller.nameEn ? seller.nameEn : seller.name} · <T ar="المتجر" /></> : <T ar="المتجر" />}
        </h1>
        <p className="mt-1 text-[13px] font-semibold text-muted">
          {seller || view === "salons" ? (
            <T ar="منتجات من صالونات وسبا وكوافيرات Touch — الدفع كاش عند الاستلام أو تحويل إنستا باي." />
          ) : (
            <T ar="منتجات من Touch — الدفع كاش عند الاستلام أو تحويل إنستا باي." />
          )}
        </p>
      </div>

      {seller ? null : (
        <div className="mt-3 flex gap-2 px-[22px]">
          <Link
            href={cat ? `/shop?cat=${cat}` : "/shop"}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-bold ${view === "platform" ? "bg-sel text-selfg" : "bg-card text-ink2 shadow-soft"}`}
          >
            <T ar="من Touch" />
          </Link>
          <Link
            href={cat ? `/shop?cat=${cat}&source=salons` : "/shop?source=salons"}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-bold ${view === "salons" ? "bg-sel text-selfg" : "bg-card text-ink2 shadow-soft"}`}
          >
            <T ar="منتجات الصالونات" />
          </Link>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2 px-[22px] pb-1">
        <Link
          href={seller ? `/shop?salon=${salon}` : view === "salons" ? "/shop?source=salons" : "/shop"}
          className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-bold ${!cat ? "bg-sel text-selfg" : "bg-card text-ink2 shadow-soft"}`}
        >
          <T ar="الكل" />
        </Link>
        {PRODUCT_CATEGORIES.map((c) => (
          <Link
            key={c}
            href={`/shop?cat=${c}${seller ? `&salon=${salon}` : view === "salons" ? "&source=salons" : ""}`}
            className={`shrink-0 rounded-full px-4 py-2 text-[13px] font-bold ${cat === c ? "bg-sel text-selfg" : "bg-card text-ink2 shadow-soft"}`}
          >
            {catLabel(c)}
          </Link>
        ))}
      </div>

      {products.length === 0 ? (
        <div className="mx-[22px] mt-6 rounded-2xl bg-card p-5 text-center shadow-soft">
          <p className="text-[13px] font-bold text-ink"><T ar="مفيش منتجات في القسم ده لسه." /></p>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-3 px-[22px]">
          {products.map((p) => (
            <Link key={p.id} href={`/shop/${p.id}${seller ? `?salon=${salon}` : ""}`} className="overflow-hidden rounded-2xl bg-card shadow-soft">
              <div className="relative">
                <div className="relative h-[132px] w-full">
                  {hidden.has(p.image) ? (
                    <div className="grid h-full w-full place-items-center bg-line/40 text-[11px] font-bold text-muted">
                      <T ar="الصورة اتشالت للمراجعة" />
                    </div>
                  ) : (
                    <Photo src={p.image} fill sizes="(max-width: 430px) 45vw, 200px" className="object-cover" />
                  )}
                </div>
                {p.stock <= 0 ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-[rgba(20,10,30,.55)]">
                    <span className="rounded-full bg-card px-3 py-1 text-[13px] font-bold text-ink"><T ar="غير متوفر" /></span>
                  </div>
                ) : null}
              </div>
              <div className="p-2.5">
                <div className="line-clamp-2 min-h-[34px] text-[13px] font-bold leading-snug text-ink">{label(p)}</div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-[13px] font-bold text-rosedeep"><Price p={p.price} /></span>
                  <span className="rounded-full bg-blush2 px-2 py-0.5 text-[13px] font-semibold text-muted">
                    {catLabel(p.category as ProductCategoryName)}
                  </span>
                </div>
                {view === "salons" && p.salon ? (
                  <div className="mt-1 truncate text-[13px] font-semibold text-muted">
                    {locale === "en" && p.salon.nameEn ? p.salon.nameEn : p.salon.name}
                  </div>
                ) : null}
              </div>
            </Link>
          ))}
        </div>
      )}
      <div className="h-24" />
      <span className="hidden">{catAr("WIGS")}</span>
    </Shell>
  );
}
