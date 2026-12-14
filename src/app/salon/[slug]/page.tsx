import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { salonPageData } from "@/lib/queries";
import { BtnLink, Rate, Pill } from "@/components/ui";
import { contactIntl, supportLink, telHrefFor, waLinkFor } from "@/lib/whatsapp";
import { IconBack, IconPin, IconStore, IconClock, IconStar, IconWhatsApp } from "@/components/icons";
import { formatEGP } from "@/lib/money";
import { clock, shortDate, clockIn, longDateIn, shortDateIn, prettyPhone } from "@/lib/format";
import { T } from "@/components/t";
import { SalonFlipCard } from "@/components/salon-flip-card";
import { PhoneLink } from "@/components/phone-link";
import { SocialLinks } from "@/components/social-links";
import { openUntilIn } from "@/lib/format";
import { SERVICE_PLACE_LABEL } from "@/lib/config";
import { Clock, Price } from "@/components/l10n";
import { getLocale } from "@/lib/locale";
import { translate } from "@/lib/i18n";
import { FavoriteButton } from "@/components/favorite-button";
import { Photo } from "@/components/photo";
import { PhotoHero, PhotoStrip } from "@/components/photo-gallery";
import { CustomerNav } from "@/components/nav";
import { customerPendingCount } from "@/lib/queries";

export default async function SalonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await getLocale();
  const t = (ar: string) => translate(locale, ar);
  const session = await getSession();
  if (!session) redirect("/welcome");

  // the whole screen in two round-trips: the reader and the salon first, then
  // everything keyed on the salon, instead of seven waits in a row
  const { user, salon, saved, loyalty, next, products: salonProducts } = await salonPageData(slug, session.userId);
  const pending = user ? await customerPendingCount(user.id) : 0;
  if (!user) redirect("/welcome");

  const favType = salon.type === "INDIVIDUAL" ? "STYLIST" : salon.type === "SPA" ? "SPA" : "SALON";
  // a pending or rejected stylist page is only visible to her owner and to admins
  const ownerBlocked = !!salon.owner && !salon.owner.isActive;
  if ((salon.status !== "APPROVED" || ownerBlocked) && salon.ownerId !== user.id && user.role !== "SUPER_ADMIN") notFound();

  const photoCount = (salon.coverPhoto ? 1 : 0) + salon.photos.filter((x) => x !== salon.coverPhoto).length;
  const sage = salon.type === "SPA";
  const individual = salon.type === "INDIVIDUAL";
  // the contact chips read what the row actually carries: a salon with no number of its
  // own is offered the Touch line instead of a chip that would open a chat with nobody
  const hasNumber = Boolean((salon.whatsapp ?? "").trim() || (salon.phone ?? "").trim());
  const accentText = sage ? "text-sagedeep" : "text-rosedeep";
  const grad = sage ? "grad-sage" : "grad-rose";
  const memberSince = new Intl.DateTimeFormat("ar-EG", { month: "long", year: "numeric" }).format(new Date(2025, 5, 1));

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] pb-[calc(196px+env(safe-area-inset-bottom))]">
      {/* stays put while the page scrolls: the arrow in the hero used to scroll away with it */}
      <div className="pointer-events-none fixed inset-x-0 top-3 z-[500] mx-auto flex w-full max-w-[430px] justify-start px-4">
        <Link href="/" aria-label="رجوع" className="pointer-events-auto flex tap44 h-9 w-9 items-center justify-center rounded-full bg-card/95 shadow-soft backdrop-blur">
          <IconBack size={15} />
        </Link>
      </div>
      <div className="relative h-[210px] overflow-hidden">
        <PhotoHero
          src={salon.coverPhoto}
          photos={[salon.coverPhoto, ...salon.photos.filter((x) => x !== salon.coverPhoto)]}
          className="h-[210px]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[rgba(58,34,41,.45)] to-transparent" />

        <div className="absolute right-16 top-4">
          <FavoriteButton targetType={favType} targetId={salon.id} saved={saved} />
        </div>
        <span className="absolute left-4 top-4 rounded-full bg-white/90 px-2 py-1 text-[13px] font-bold text-ink2">
          <span className="num">{photoCount}</span> {locale === "en" ? (photoCount === 1 ? "photo" : "photos") : <T ar="صورة" />} </span>
      </div>

      <SalonFlipCard
        kind={individual ? "stylist" : "salon"}
        front={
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
                <h1 className="truncate font-kufi text-[16px] font-bold">{salon.name}</h1>
                <div className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-muted">
                  {salon.reviewCount > 0 ? (
                    <>
                      <Rate value={salon.rating} size={10} />
                      <span className="num">{salon.reviewCount} <T ar="تقييم" /></span>
                    </>
                  ) : (
                    <span className="font-extrabold text-rosedeep"><T ar="جديدة على Touch" /></span>
                  )}
                  <span className="inline-block h-[3px] w-[3px] rounded-full bg-[#D6C0C4]" />
                  <span><T ar={salon.district} /></span>
                  <span className="num">· {salon.distanceKm} <T ar="كم" /></span>
                </div>
              </div>
            </div>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              <Pill tone="green">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-ok" /><T ar="مفتوح دلوقتي · لحد" /> {openUntilIn(salon.openUntil, locale)}
              </Pill>
              <Pill tone={sage ? "sage" : "rose"}>
                {individual ? <T ar="كوافيرة مستقلة" /> : sage ? <T ar="سبا نسائي" /> : <T ar="صالون نسائي" />}
              </Pill>
              <Pill tone="grey">
                {individual ? <T ar="الدفع للكوافيرة في الآخر" /> : <T ar="الدفع في الصالون" />}
              </Pill>
              {individual ? <Pill tone="grey"><T ar={SERVICE_PLACE_LABEL[salon.servicePlace]} /></Pill> : null}
              {individual && salon.status !== "APPROVED" ? (
                <Pill tone="rose">{salon.status === "PENDING" ? <T ar="قيد المراجعة" /> : <T ar="محتاج تعديل" />}</Pill>
              ) : null}
            </div>
            <div className="mt-2 flex items-center gap-1 text-[13px] font-semibold text-muted">
              {/* a salon's address is somewhere the customer goes; a freelance stylist travels,
                  so hers is her base, marked as a place rather than a destination */}
              {individual ? <IconStore size={11} className={accentText} /> : <IconPin size={11} className={accentText} />}
              {individual ? <><T ar="مقرها" /> · {salon.address}</> : salon.address}
            </div>
            {salon.services.length ? (
              <div className="mt-2.5 space-y-1 rounded-xl bg-blush px-2.5 py-2">
                {salon.services.slice(0, 3).map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-2 text-[13px]">
                    <span className="truncate font-bold text-ink2">{s.name}</span>
                    <span className="num shrink-0 font-extrabold text-rosedeep"><Price p={s.price} currency={salon.currency as any} /></span>
                  </div>
                ))}
              </div>
            ) : null}
          </>
        }
        back={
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
        }
      />

      <div className="mx-[clamp(8px,2.6vw,28px)] mt-2 flex gap-1.5">
        {hasNumber ? (
          <a
            href={waLinkFor(salon.type, salon.whatsapp || salon.phone || "", t("أهلاً، عايزة أستفسر عن الخدمات"))}
            target="_blank"
            rel="noreferrer"
            className="flex h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-oksoft text-[13px] font-bold text-ok"
          >
            <IconWhatsApp size={13} /> <T ar="تواصلي على واتساب" />
          </a>
        ) : (
          <a
            href={supportLink(t("أهلاً، عايزة أستفسر عن الخدمات"))}
            target="_blank"
            rel="noreferrer"
            className="flex h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-oksoft text-[13px] font-bold text-ok"
          >
            <IconWhatsApp size={13} /> <T ar="كلّمي Touch على واتساب" />
          </a>
        )}
        {salon.phone ? (
          <PhoneLink
            href={telHrefFor(salon.type, salon.phone)}
            displayNumber={prettyPhone(contactIntl(salon.type, salon.phone))}
            iconClassName={accentText}
            className="flex h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-blush text-[13px] font-bold text-ink2"
          />
        ) : null}
      </div>

      {individual && (salon.bio || salon.specialties.length) ? (
        <div className="mx-[22px] mt-3 rounded-[20px] bg-card p-3.5 shadow-soft">
          {salon.bio ? <p className="text-[13px] leading-relaxed font-semibold text-soft">{salon.bio}</p> : null}
          {salon.specialties.length ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {salon.specialties.map((sp) => (
                <span key={sp} className="rounded-full bg-blush px-2 py-1 text-[13px] font-extrabold text-rosedeep">
                  {sp}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {individual && photoCount ? (
        <>
          <div className="mt-5 flex items-baseline justify-between px-[22px]">
            <h2 className="text-[15px] font-bold"><T ar="شغلها" /></h2>
            <span className="num text-[13px] font-bold text-muted">{salon.photos.length} {locale === "en" ? (salon.photos.length === 1 ? "photo" : "photos") : <T ar="صورة" />}</span>
          </div>
          <PhotoStrip photos={salon.photos} className="mt-2 px-[22px]" />
        </>
      ) : null}

      {salonProducts.length ? (
        <>
          <div className="mt-5 flex items-baseline justify-between px-[22px]">
            <h2 className="text-[15px] font-bold">{individual ? <T ar="منتجات الكوافيرة" /> : <T ar="منتجات الصالون" />}</h2>
            <Link href={`/shop?salon=${salon.slug}`} className="text-[13px] font-bold text-rosedeep"><T ar="عرض الكل" /></Link>
          </div>
          <div className="mt-2 flex gap-2.5 overflow-x-auto px-[22px] pb-1">
            {salonProducts.map((p) => (
              <Link key={p.id} href={`/shop/${p.id}`} className="w-[124px] shrink-0 overflow-hidden rounded-2xl bg-card shadow-soft">
                <div className="relative h-[92px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <Photo src={p.image} alt="" fill sizes="(max-width: 430px) 33vw, 140px" className="object-cover" />
                  {p.stock <= 0 ? (
                    <span className="absolute inset-x-1 bottom-1 rounded-full bg-card/95 py-0.5 text-center text-[13px] font-bold text-ink"><T ar="غير متوفر" /></span>
                  ) : null}
                </div>
                <div className="p-2">
                  <div className="text-[13px] leading-tight font-bold text-ink">{locale === "en" && p.nameEn ? p.nameEn : p.name}</div>
                  <div className="mt-0.5 text-[13px] font-bold text-rosedeep"><Price p={p.price} /></div>
                </div>
              </Link>
            ))}
          </div>
        </>
      ) : null}

      {salon.offers.length ? (
        <>
          <div id="offers" className="mt-5 flex items-baseline justify-between px-[22px]">
            <h2 className="text-[15px] font-bold"><T ar="العروض" /></h2>
            <span className="num text-[13px] font-bold text-muted">{salon.offers.length} {locale === "en" ? (salon.offers.length === 1 ? "offer" : "offers") : <T ar="عرض" />}</span>
          </div>
          <div className="mt-2 flex gap-2 overflow-x-auto px-[22px] pb-1">
            {salon.offers.map((o) => (
              <div key={o.id} className="w-[230px] shrink-0 rounded-2xl bg-card p-3 shadow-soft">
                <span className="rounded-full bg-rosesoft px-2 py-0.5 text-[13px] font-extrabold text-rosedeep">{locale === "en" && o.badgeEn ? o.badgeEn : <T ar={o.badge} />}</span>
                <div className="mt-1.5 text-[13px] leading-tight font-bold text-ink">{locale === "en" && o.titleEn ? o.titleEn : <T ar={o.title} />}</div>
                <div className="mt-0.5 line-clamp-2 text-[13px] font-semibold text-muted">{locale === "en" && o.subtitleEn ? o.subtitleEn : <T ar={o.subtitle} />}</div>
              </div>
            ))}
          </div>
        </>
      ) : null}

      <div className="mt-5 flex items-baseline justify-between px-[22px]">
        <h2 className="text-[15px] font-bold"><T ar="الخدمات والأسعار" /></h2>
        <span className="num text-[13px] font-bold text-muted">{salon.services.length} <T ar="خدمات" /></span>
      </div>
      <div className="mt-2 space-y-1.5 px-[22px]">
        {salon.services.map((s) => (
          <Link key={s.id} href={`/salon/${salon.slug}/book?service=${s.id}`} className="flex items-center justify-between rounded-2xl bg-card px-3 py-2.5 shadow-soft">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-[13px] font-bold">{s.name}</span>
                {s.popular ? <Pill tone="rose"><T ar="الأكثر طلباً" /></Pill> : null}
              </div>
              <div className="mt-0.5 text-[13px] font-semibold text-muted">
                <span className="num">{s.durationMin}</span> <T ar="دقيقة" /> {s.note ? ` · ${s.note}` : ""}
              </div>
            </div>
            <div className="shrink-0 text-left">
              <b className="num block text-[13px] font-extrabold text-rosedeep"><Price p={s.price} currency={salon.currency as any} /></b>
            </div>
          </Link>
        ))}
      </div>

      {salon.staff.length ? (
        <div className="mt-5 flex items-baseline justify-between px-[22px]">
          <h2 className="text-[15px] font-bold"><T ar="الفريق" /></h2>
          <span className="num text-[13px] font-bold text-muted">{salon.staff.length} {locale === "en" ? (salon.staff.length === 1 ? "member" : "members") : <T ar="عضوات" />}</span>
        </div>
      ) : null}
      <div className={`mt-2 flex gap-2 overflow-x-auto px-[22px] pb-1 ${salon.staff.length ? "" : "hidden"}`}>
        {salon.staff.map((st) => (
          <div key={st.id} className="w-[112px] shrink-0 rounded-2xl bg-card p-2 shadow-soft">
            <div className="h-[62px] w-full overflow-hidden rounded-xl bg-blush">
              <Photo src={st.photo ?? "/photos/team1.jpg"} alt={st.name} width={62} height={62} sizes="62px" className="h-full w-full object-cover" />
            </div>
            <div className="mt-1.5 truncate text-[13px] font-bold">{st.name}</div>
            <div className="truncate text-[13px] font-semibold text-muted"><T ar={st.title.split("·")[0].trim()} /></div>
            <div className="mt-0.5 flex items-center gap-1 text-[13px] font-extrabold">
              <IconStar size={8} className="text-warn" />
              <span className="num">{st.rating.toFixed(1)}</span>
            </div>
          </div>
        ))}
      </div>

      {salon.reviews.length ? (
        <>
          <div className="mt-5 flex items-baseline justify-between px-[22px]">
            <h2 id="reviews" className="scroll-mt-4 text-[15px] font-bold"><T ar="آخر التقييمات" /></h2>
            <span className="num text-[13px] font-bold text-muted">{salon.reviewCount} <T ar="تقييم" /></span>
          </div>
          <div className="mt-2 space-y-1.5 px-[22px]">
            {salon.reviews.slice(0, 3).map((r) => (
              <div key={r.id} className="rounded-2xl bg-card p-2.5 shadow-soft">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-bold">{r.customer.name}</span>
                  <Rate value={r.rating} size={9} />
                </div>
                <p className="mt-1 text-[13px] leading-relaxed font-semibold text-soft">{r.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-2 px-[22px]">
            <Link href={`/salon/${salon.slug}/reviews`} className="block text-[13px] font-extrabold text-rosedeep">
              <T ar="شوفي كل التقييمات" />
            </Link>
          </div>
        </>
      ) : null}

      <div className="fixed inset-x-0 bottom-[calc(74px+env(safe-area-inset-bottom))] z-40 mx-auto w-full max-w-[430px] border-t border-line bg-card/95 p-3">
        <div className="flex items-center gap-3">
          <div className="min-w-0 max-w-[45%] shrink-0">
            <div className="num text-[14px] font-extrabold text-rosedeep"><T ar="من" /> <Price p={salon.priceFrom} currency={salon.currency as any} /></div>
            <div className="flex items-center gap-1 text-[13px] font-semibold text-muted">
              <span className="shrink-0"><IconClock size={10} /></span>
              <span className="truncate">{next.slot ? `${t("أقرب ميعاد")} ${clockIn(next.slot, locale)}` : t("المواعيد بتتأكد على واتساب")}</span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <BtnLink href={`/salon/${salon.slug}/book`} tone={sage ? "sage" : "rose"}>
              <IconWhatsApp size={16} /> <T ar="احجزي موعد" /> </BtnLink>
          </div>
        </div>
      </div>
      <CustomerNav pending={pending} />
    </div>
  );
}
