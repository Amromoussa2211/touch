import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { CustomerNav, Shell } from "@/components/nav";
import { customerPendingCount } from "@/lib/queries";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import { AddToCart } from "@/components/add-to-cart";
import { type ProductCategoryName } from "@/lib/shop";
import { CATEGORY_LABEL } from "@/lib/shop";
import { getLocale } from "@/lib/locale";
import { translate } from "@/lib/i18n";
import { FavoriteButton } from "@/components/favorite-button";
import { PhotoHero } from "@/components/photo-gallery";
import { hiddenImageUrls } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function ProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salon?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const { id } = await params;
  const { salon } = await searchParams;
  const locale = await getLocale();
  const p = await db.product.findUnique({ where: { id }, include: { salon: { select: { slug: true, name: true, nameEn: true, type: true } } } });
  if (!p || !p.isActive) notFound();
  const pending = await customerPendingCount(user.id);
  const saved = await db.favorite.findUnique({ where: { userId_targetType_targetId: { userId: user.id, targetType: "PRODUCT", targetId: p.id } } }).catch(() => null);
  const hidden = await hiddenImageUrls([p.image]);


  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {hidden.has(p.image) ? (
          <div className="grid h-[240px] w-full place-items-center bg-line/40 text-[13px] font-bold text-muted">
            <T ar="الصورة اتشالت للمراجعة" />
          </div>
        ) : (
          <PhotoHero src={p.image} photos={[p.image]} className="h-[240px]" />
        )}
        <Link href={salon ? `/shop?salon=${salon}` : "/shop"} aria-label={translate(locale, "رجوع")} className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-card/90 text-[16px] font-bold text-ink shadow-soft">
          ‹
        </Link>
        <div className="absolute top-4 left-4">
          <FavoriteButton targetType="PRODUCT" targetId={p.id} saved={!!saved} />
        </div>
      </div>

      <div className="px-[22px] pt-4">
        <div className="flex items-start justify-between gap-3">
          <h1 className="font-kufi text-[18px] font-bold leading-snug text-ink">
            {locale === "en" && p.nameEn ? p.nameEn : p.name}
          </h1>
          <span className="shrink-0 rounded-full bg-blush2 px-2.5 py-1 text-[13px] font-semibold text-muted">
            {locale === "en" ? CATEGORY_LABEL[p.category as ProductCategoryName].en : CATEGORY_LABEL[p.category as ProductCategoryName].ar}
          </span>
        </div>
        <div className="mt-2 text-[19px] font-extrabold text-rosedeep"><Price p={p.price} /></div>
        {p.salon ? (
          <Link href={`/shop?salon=${p.salon.slug}`} className="mt-1 inline-block text-[13px] font-bold text-ink2">
            {locale === "en" && p.salon.nameEn ? p.salon.nameEn : p.salon.name} ›
          </Link>
        ) : (
          <div className="mt-1 text-[13px] font-semibold text-muted"><T ar="من Touch مباشرة" /></div>
        )}

        <p className="mt-3 text-[13px] font-semibold leading-relaxed text-soft">
          {locale === "en" && p.descriptionEn ? p.descriptionEn : p.description}
        </p>

        <div className="mt-4 rounded-2xl bg-card p-3 shadow-soft">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-ink2">
            <span className="text-[15px]">💵</span>
            <T ar="الدفع كاش عند الاستلام، أو تحويل إنستا باي وقت إتمام الطلب." />
          </div>
        </div>

        <div className="mt-4">
          <AddToCart productId={p.id} stock={p.stock} />
        </div>
      </div>
      <div className="h-24" />
    </Shell>
  );
}
