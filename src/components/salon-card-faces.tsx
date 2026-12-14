"use client";

import { Pill, Rate } from "@/components/ui";
import { Price } from "@/components/l10n";
import { Photo } from "@/components/photo";
import { SocialLinks } from "@/components/social-links";
import { T } from "@/components/t";
import { IconPin, IconStore } from "@/components/icons";
import { openUntilIn } from "@/lib/format";
import { SERVICE_PLACE_LABEL } from "@/lib/config";
import { translate, type Locale } from "@/lib/i18n";
import { waLinkFor } from "@/lib/whatsapp";
import type { Currency } from "@/lib/money";

/**
 * The two faces of the profile card, in one place.
 *
 * They used to be written inline in the salon screen, so a second card anywhere else
 * (the landing page) would have been a copy that drifts the first time either side
 * changes. Both callers now draw the same component: the salon screen passes a real
 * salon, the landing passes the demo one, and the card cannot look like two designs.
 *
 * Everything that depends on the request (the WhatsApp line a chip opens, the reader's
 * language) arrives as a prop, so this file stays a plain client component.
 */
export type CardSalon = {
  id: string;
  name: string;
  type: string;
  status: string;
  /** every field below may be missing on a row imported from a public listing: the card
   *  then draws what exists and leaves the rest out, instead of a blank chip or a zero */
  district?: string | null;
  address?: string | null;
  distanceKm?: number | null;
  rating: number;
  reviewCount: number;
  openUntil?: string | null;
  currency?: string;
  servicePlace?: string | null;
  avatarUrl?: string | null;
  services: { id: string; name: string; price: number }[];
  offers: {
    id: string;
    title: string;
    titleEn?: string | null;
    subtitle: string;
    subtitleEn?: string | null;
    badge?: string | null;
    badgeEn?: string | null;
  }[];
  whatsapp?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  instagram?: string | null;
  tiktok?: string | null;
  xHandle?: string | null;
  facebook?: string | null;
};

type Props = {
  salon: CardSalon;
  locale: Locale;
  /** the landing puts the card under its own h1, so the card's name is not a second one */
  nameAs?: "h1" | "h2";
};

export function SalonCardFront({ salon, locale, nameAs = "h1" }: Props) {
  const individual = salon.type === "INDIVIDUAL";
  const sage = salon.type === "SPA";
  const accentText = sage ? "text-sagedeep" : "text-rosedeep";
  const grad = sage ? "grad-sage" : "grad-rose";
  const Name = nameAs;

  return (
    <>
      <div className="flex items-start gap-3">
        {salon.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <Photo src={salon.avatarUrl} alt={salon.name} width={52} height={52} sizes="52px" className="h-[52px] w-[52px] shrink-0 rounded-2xl object-cover" />
        ) : (
          <div className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl ${grad} font-kufi text-[19px] font-bold text-white`}>
            {salon.name.trim().slice(0, 1)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <Name className="line-clamp-2 break-words font-kufi text-[16px] font-bold" dir="auto">{salon.name}</Name>
          <div className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-muted">
            {salon.reviewCount > 0 ? (
              <>
                <Rate value={salon.rating} size={10} />
                <span className="num">{salon.reviewCount} <T ar="تقييم" /></span>
              </>
            ) : (
              <span className="font-extrabold text-rosedeep"><T ar="جديدة على Touch" /></span>
            )}
            {salon.district ? (
              <>
                <span className="inline-block h-[3px] w-[3px] rounded-full bg-[#D6C0C4]" />
                <span><T ar={salon.district} /></span>
              </>
            ) : null}
            {salon.distanceKm != null ? (
              <span className="num">· {salon.distanceKm} <T ar="كم" /></span>
            ) : null}
          </div>
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Pill tone="green">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-ok" /><T ar="مفتوح دلوقتي · لحد" /> {openUntilIn(salon.openUntil ?? "", locale)}
        </Pill>
        <Pill tone={sage ? "sage" : "rose"}>
          {individual ? <T ar="كوافيرة مستقلة" /> : sage ? <T ar="سبا نسائي" /> : <T ar="صالون نسائي" />}
        </Pill>
        <Pill tone="grey">
          {individual ? <T ar="الدفع للكوافيرة في الآخر" /> : <T ar="الدفع في الصالون" />}
        </Pill>
        {individual ? <Pill tone="grey"><T ar={SERVICE_PLACE_LABEL[salon.servicePlace ?? "CUSTOMER_PLACE"]} /></Pill> : null}
        {individual && salon.status !== "APPROVED" ? (
          <Pill tone="rose">{salon.status === "PENDING" ? <T ar="قيد المراجعة" /> : <T ar="محتاج تعديل" />}</Pill>
        ) : null}
      </div>
      {salon.address ? (
        <div className="mt-2 flex items-start gap-1 text-[13px] font-semibold text-muted">
          {/* a salon's address is somewhere the customer goes; a freelance stylist travels,
              so hers is her base, marked as a place rather than a destination.
              The address may be Latin inside an RTL card: it wraps on its own direction
              instead of being cut at the edge. */}
          <span className="mt-[3px] shrink-0">
            {individual ? <IconStore size={11} className={accentText} /> : <IconPin size={11} className={accentText} />}
          </span>
          <span className="min-w-0 flex-1" dir="auto" style={{ unicodeBidi: "plaintext", overflowWrap: "anywhere" }}>
            {individual ? <><T ar="مقرها" /> · {salon.address}</> : salon.address}
          </span>
        </div>
      ) : null}
      {salon.services.length ? (
        <div className="mt-2.5 space-y-1 rounded-xl bg-blush px-2.5 py-2">
          {salon.services.slice(0, 3).map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-2 text-[13px]">
              <span className="truncate font-bold text-ink2">{s.name}</span>
              <span className="num shrink-0 font-extrabold text-rosedeep"><Price p={s.price} currency={(salon.currency ?? "EGP") as Currency} /></span>
            </div>
          ))}
        </div>
      ) : (
        // a row imported from a public listing has no price list yet: it says so in one
        // finished-looking line instead of drawing an empty box
        <div className="mt-2.5 rounded-xl bg-blush px-2.5 py-2 text-[13px] font-semibold text-muted">
          <T ar="لسه مفيش خدمات متاحة — كلمي الصالون على واتساب" />
        </div>
      )}
    </>
  );
}

export function SalonCardBack({ salon, locale }: Props) {
  const individual = salon.type === "INDIVIDUAL";
  const t = (ar: string) => translate(locale, ar);

  return (
    <>
      <div className="flex items-center justify-between">
        <span className="font-kufi text-[15px] font-bold"><T ar="العروض" /></span>
        <span className="rounded-full bg-blush px-2 py-0.5 text-[13px] font-extrabold text-rosedeep">
          <span className="num">{salon.offers.length}</span>
        </span>
      </div>
      {salon.offers.length ? (
        <div className="mt-1.5 space-y-1.5">
          {salon.offers.slice(0, 2).map((o) => (
            <div key={o.id} className="rounded-xl bg-blush px-2.5 py-1.5">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[13px] font-extrabold text-ink2">{locale === "en" && o.titleEn ? o.titleEn : <T ar={o.title} />}</span>
                {o.badge ? <span className="shrink-0 rounded bg-card px-1.5 py-0.5 text-[13px] font-extrabold text-rosedeep">{locale === "en" && o.badgeEn ? o.badgeEn : <T ar={o.badge} />}</span> : null}
              </div>
              <div className="truncate text-[13px] font-semibold text-muted">{locale === "en" && o.subtitleEn ? o.subtitleEn : <T ar={o.subtitle} />}</div>
            </div>
          ))}
          {salon.offers.length > 2 ? (
            <a href="#offers" className="block text-[13px] font-extrabold text-rosedeep"><T ar="شوفي كل العروض" /></a>
          ) : null}
        </div>
      ) : (
        <div className="mt-1.5 rounded-xl bg-blush px-2.5 py-2 text-[13px] font-semibold text-muted">
          <T ar="مفيش عروض دلوقتي — تابعتينا قريب" />
        </div>
      )}

      <div className="mt-2.5 space-y-1.5">
        {/* the WhatsApp and phone chips are drawn under the card, where they are on
            screen without a tap: they used to live here, on the back face, and nothing
            renders a flip card's back until someone taps it */}
        <SocialLinks
          salon={{
            whatsappHref: waLinkFor(salon.type, salon.whatsapp || salon.phone || "", t("أهلاً، عايزة أستفسر عن الخدمات")),
            email: salon.email,
            website: salon.website,
            instagram: salon.instagram,
            tiktok: salon.tiktok,
            xHandle: salon.xHandle,
            facebook: salon.facebook,
          }}
        />
      </div>
    </>
  );
}
