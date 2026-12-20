import { Photo } from "@/components/photo";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { listSalons, nextFreeSlot, customerPendingCount, hiddenImageUrls } from "@/lib/queries";
import { BigSalonCard, CompactSalonCard } from "@/components/salon-card";
import { SectionHead, Empty } from "@/components/ui";
import { IconPin, IconSearch, IconCalendar } from "@/components/icons";
import { CustomerNav, Shell } from "@/components/nav";
import { NotificationBell } from "@/components/notification-bell";
import { unreadCount } from "@/lib/notifications";
import { clock } from "@/lib/format";
import { formatEGP } from "@/lib/money";
import { T } from "@/components/t";
import { translate } from "@/lib/i18n";
import { LocaleSwitch } from "@/components/locale-switch";
import { getLocale } from "@/lib/locale";
import { Clock, Price } from "@/components/l10n";
import { ThemeToggle } from "@/components/theme-toggle";
import { db as dbx } from "@/lib/db";
import { wheelOptions } from "@/lib/wheel";
import { NearMe } from "@/components/near-me";

export default async function Home() {
  const locale = await getLocale();
  const t = (ar: string) => translate(locale, ar);
  const user = await currentUser();
  // the home strip teases the platform store, the same products the shop tab leads with
  const platformStrip = await dbx.product.findMany({ where: { isActive: true, salonId: null, category: { not: "WIGS" } }, orderBy: [{ sortOrder: "asc" }], take: 4 });
  const shopStrip = platformStrip.length
    ? platformStrip
    : await dbx.product.findMany({ where: { isActive: true, category: { not: "WIGS" } }, orderBy: [{ sortOrder: "asc" }], take: 4 });
  if (!user) redirect("/welcome");
  if (user.role !== "CUSTOMER") redirect(user.role === "SUPER_ADMIN" ? "/admin" : "/owner");

  const [salons, pending, wheel, unread] = await Promise.all([
    listSalons({ take: 8 }),
    customerPendingCount(user.id),
    wheelOptions(),
    unreadCount(user.id),
  ]);
  // a product photo still waiting for approval is not shown on the home strip
  const hiddenProducts = await hiddenImageUrls(shopStrip.map((p) => p.image));
  const first = salons[0];
  const next = first ? await nextFreeSlot(first.id) : { slot: null, service: null };
  const hour = new Date().getHours();
  const greeting = hour < 12 ? t("صباح الخير") : t("مساء الخير");

  return (
    <Shell nav={<CustomerNav pending={pending} />}>
      <div className="flex items-start justify-between px-[22px] pt-5">
        <div>
          <div className="text-[13px] font-semibold text-muted">{greeting}</div>
          <div className="mt-1 font-kufi text-[19px] font-bold">{user.name}</div>
          <div className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-soft">
            <IconPin size={12} className="text-rosedeep" />
            <b className="font-extrabold text-ink"><T ar={user.district ?? "المعادي"} /></b> · <T ar="القاهرة" /> </div>
        </div>
        <div className="flex shrink-0 items-center gap-2.5">
          <LocaleSwitch locale={locale} back="/" />
          <ThemeToggle compact />
          <NotificationBell count={unread} />
          <div className="h-11 w-11 overflow-hidden rounded-full border-[2.2px] border-white bg-gradient-to-br from-rosesoft to-rose shadow-[0_8px_16px_-9px_rgba(58,34,41,.6)]">
            {user.avatarUrl ? (
              <Photo src={user.avatarUrl} alt={user.name} width={44} height={44} sizes="44px" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center font-kufi text-[16px] font-bold text-white">{user.name.slice(0, 1)}</span>
            )}
          </div>
        </div>
      </div>

      <Link href="/search" className="mx-[22px] mt-3 flex h-[46px] items-center gap-2.5 rounded-2xl bg-card px-4 shadow-soft">
        <IconSearch size={16} className="text-muted" />
        <span className="text-[13px] font-medium text-muted"><T ar="ابحثي عن صالون أو خدمة" /></span>
      </Link>

      <div className="mx-[22px] mt-2">
        <NearMe />
      </div>

      <SectionHead title="من المتجر" action="كل المنتجات" href="/shop" />
      <div className="flex gap-2.5 overflow-x-auto px-[22px] pb-1">
        {shopStrip.map((p) => (
          <Link key={p.id} href={`/shop/${p.id}`} className="w-[124px] shrink-0 overflow-hidden rounded-2xl bg-card shadow-soft">
            <div className="relative h-[92px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <Photo src={hiddenProducts.has(p.image) ? null : p.image} alt="" fill sizes="(max-width: 430px) 50vw, 215px" className="object-cover" />
              {p.stock <= 0 ? (
                <span className="absolute inset-x-1 bottom-1 rounded-full bg-card/95 py-0.5 text-center text-[13px] font-bold text-ink"><T ar="غير متوفر" /></span>
              ) : null}
            </div>
            <div className="p-2">
              <div className="text-[13px] leading-tight font-bold text-ink">{locale === "en" && p.nameEn ? p.nameEn : p.name}</div>
              <div className="mt-0.5 whitespace-nowrap text-[13px] font-bold text-rosedeep"><Price p={p.price} /></div>
            </div>
          </Link>
        ))}
      </div>

      {next.slot && first ? (
        <Link href={`/salon/${first.slug}/book`} className="mx-[22px] mt-3 flex items-center gap-2.5 rounded-[15px] bg-card p-2 shadow-soft">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] bg-gradient-to-br from-[#F3D9D6] to-[#E3B6B8] text-rosedeep">
            <IconCalendar size={14} />
          </div>
          <div className="min-w-0 flex-1">
            <b className="block text-[13px] leading-snug font-extrabold"><T ar="أقرب موعد فاضي في" /> {first.name}</b>
            <span className="mt-0.5 block text-[13px] leading-snug font-semibold text-muted">
              {locale === "en" && (next.service as any)?.nameEn ? (next.service as any).nameEn : next.service?.name} · {next.service?.durationMin} <T ar="دقيقة ·" /> <span className="whitespace-nowrap"><Price p={next.service?.price ?? 0} /></span>
            </span>
          </div>
          <div className="shrink-0 text-left">
            <b className="num block font-kufi text-[13px] font-bold text-rosedeep"><Clock at={next.slot} /></b>
            <span className="block text-[13px] font-semibold text-muted"><T ar="احجزي" /></span>
          </div>
        </Link>
      ) : null}

      <div className="mt-2.5 flex flex-wrap gap-x-1.5 gap-y-2.5 px-[22px]">
        <Link href="/search" className="tap44 flex h-[34px] shrink-0 items-center rounded-full bg-sel px-2.5 text-[13px] font-bold text-selfg"><T ar="الكل" /></Link>
        {[
          { k: "NAILS", l: "منيكير" },
          { k: "LASHES", l: "رموش" },
          { k: "HAIR", l: "شعر" },
          { k: "MAKEUP", l: "مكياج" },
          { k: "SPA", l: "سبا" },
        ].map((c) => (
          <Link key={c.k} href={`/search?cat=${c.k}`} className="tap44 flex h-[34px] shrink-0 items-center rounded-full border border-line bg-card px-2.5 text-[13px] font-bold text-soft">
            <T ar={c.l} />
          </Link>
        ))}
      </div>

      {wheel.length >= 2 ? (
        <Link href="/spin" className="mx-[22px] mt-3 flex items-center gap-3 overflow-hidden rounded-[18px] bg-gradient-to-l from-[#F3D9D6] to-blush2 p-3 shadow-soft">
          <MiniWheel />
          <div className="min-w-0 flex-1">
            <b className="block font-kufi text-[13px] font-bold text-ink"><T ar="مش عارفة تختاري؟" /></b>
            <span className="mt-0.5 block text-[13px] font-semibold text-soft"><T ar="لفّي عجلة لمسة وهي تختارلك خدمة" /></span>
          </div>
          <span className="flex h-8 shrink-0 items-center gap-1 rounded-full bg-card px-2.5 text-[13px] font-extrabold text-rosedeep"><T ar="لفّي" /></span>
        </Link>
      ) : null}

      <SectionHead title="صالونات قريبة منك" action="عرض الكل" href="/search" />

      <div className="space-y-2 px-[22px]">
        {salons.length === 0 ? <Empty text="مفيش صالونات ظاهرة دلوقتي" /> : null}
        {first ? <BigSalonCard salon={first} /> : null}
        {salons.slice(1, 5).map((s) => (
          <CompactSalonCard key={s.id} salon={s} />
        ))}
      </div>
    </Shell>
  );
}

/** the small wheel on the home banner: the same six slices, no animation */
function MiniWheel() {
  const colors = ["#BE5F72", "#9E4457", "#A9762A", "#6E7A55", "#55603F", "#7C4B69"];
  const n = colors.length;
  const r = 20;
  const c = 22;
  const step = (Math.PI * 2) / n;
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" className="shrink-0 drop-shadow-[0_4px_6px_rgba(58,34,41,.18)]" aria-hidden>
      <circle cx={c} cy={c} r={r + 2} fill="#FFFFFF" />
      {colors.map((color, i) => {
        const a0 = i * step - Math.PI / 2;
        const a1 = a0 + step;
        const x0 = c + r * Math.cos(a0);
        const y0 = c + r * Math.sin(a0);
        const x1 = c + r * Math.cos(a1);
        const y1 = c + r * Math.sin(a1);
        return <path key={i} d={`M ${c} ${c} L ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)} Z`} fill={color} stroke="#FFFFFF" strokeWidth="1" />;
      })}
      <circle cx={c} cy={c} r={6} fill="#FFFFFF" />
      <circle cx={c} cy={c} r={2} fill="#BE5F72" />
    </svg>
  );
}
