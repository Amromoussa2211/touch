import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { favoritesFor } from "@/lib/customer-actions";
import { FavoriteButton } from "@/components/favorite-button";
import { CustomerNav, Shell } from "@/components/nav";
import { customerPendingCount } from "@/lib/queries";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import type { Currency } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function Favorites() {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const fav = await favoritesFor(user.id);
  const pending = await customerPendingCount(user.id);

  const section = (title: string, rows: typeof fav.salons, type: "SALON" | "STYLIST" | "SPA") =>
    rows.length ? (
      <div className="mt-4">
        <h2 className="px-[22px] text-[13px] font-bold text-ink"><T ar={title} /></h2>
        <div className="mt-2 space-y-2 px-[22px]">
          {rows.map((s) => (
            <div key={s.id} className="flex items-center gap-3 rounded-2xl bg-card p-2.5 shadow-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.coverPhoto} alt="" className="h-14 w-14 rounded-xl object-cover" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-bold text-ink">{s.name}</div>
                <div className="num text-[13px] font-semibold text-muted">
                  {s.rating.toFixed(1)} ★ · {s.district}
                </div>
                <div className="mt-0.5 text-[13px] font-bold text-rosedeep">
                  <T ar="من" /> <Price p={s.priceFrom} currency={s.currency as Currency} />
                </div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <FavoriteButton targetType={type} targetId={s.id} saved />
                <Link href={`/salon/${s.slug}`} className="rounded-xl bg-blush px-3 py-2 text-[13px] font-bold text-ink2">
                  <T ar="افتحي" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    ) : null;

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <div className="px-[22px] pt-4">
        <h1 className="font-kufi text-[19px] font-bold text-ink"><T ar="المفضلة" /></h1>
        <p className="num mt-1 text-[13px] font-semibold text-muted">
          {fav.total} <T ar="عنصر محفوظ" />
        </p>
      </div>

      {fav.total === 0 ? (
        <div className="mx-[22px] mt-6 rounded-2xl bg-card p-5 text-center shadow-soft">
          <div className="text-[26px]">♡</div>
          <p className="mt-2 text-[13px] font-bold text-ink"><T ar="لسه مفيش حاجة في المفضلة" /></p>
          <p className="mt-1 text-[13px] font-semibold text-muted"><T ar="دوسي على القلب في أي صالون أو كوافيرة وهو هيظهر هنا." /></p>
          <Link href="/search" className="mt-3 inline-block rounded-xl grad-rose px-4 py-2.5 text-[13px] font-bold text-white">
            <T ar="اتفرجي على الصالونات" />
          </Link>
        </div>
      ) : null}

      {section("صالونات", fav.salons, "SALON")}
      {section("كوافيرات", fav.stylists, "STYLIST")}
      {section("سبا", fav.spas, "SPA")}
    </Shell>
  );
}
