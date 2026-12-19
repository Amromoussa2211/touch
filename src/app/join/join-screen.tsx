import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { db } from "@/lib/db";
import { cookies } from "next/headers";
import { COUNTRY_COOKIE } from "@/lib/country-pref";
import { countryOf } from "@/lib/countries";
import { districtsForCountry } from "@/lib/districts";
import { CONFIG } from "@/lib/config";
import { IconBack } from "@/components/icons";
import { T } from "@/components/t";
import { BtnLink } from "@/components/ui";
import { StylistForm } from "./stylist/stylist-form";
import { SalonForm } from "./stylist/salon-form";

const ERRORS: Record<string, string> = {
  name: "اكتبي اسمك كامل (٣ حروف على الأقل)",
  district: "اكتبي المنطقة",
  whatsapp: "الرقم مش واضح — اكتبيه بالكود الدولي زي ‎+971 50 123 4567",
  bio: "النبذة قصيرة جداً — ٢٠ حرف على الأقل",
  specialties: "اختاري تخصص واحد على الأقل",
  photos: "لازم صورة واحدة على الأقل",
  services: "ضيفي خدمة واحدة على الأقل بسعر ومدة صح",
  place: "اختاري مكان تقديم الخدمة",
  pin: "حددي مكانك على الخريطة",
  type: "الرقم ده متسجل كعميلة — سجّلي برقم تاني ككوافيرة",
  nameEn: "اكتبي اسم الصالون بالإنجليزي",
  tagline: "اكتبي وصف قصير للصالون",
  taglineEn: "اكتبي الوصف بالإنجليزي",
  phone: "الرقم مش واضح — اكتبيه بالكود الدولي زي ‎+971 50 123 4567",
  cover: "لازم صورة غلاف للصالون",
};

function allowedPlaces() {
  if (CONFIG.individualServicePlace === "HER_PLACE") return ["HER_PLACE"];
  if (CONFIG.individualServicePlace === "CUSTOMER_PLACE") return ["CUSTOMER_PLACE"];
  return ["HER_PLACE", "CUSTOMER_PLACE", "BOTH"];
}

export async function JoinScreen({
  kind,
  searchParams,
}: {
  /** which application this screen is: the salon link opens the salon form, the stylist link hers */
  kind: "salon" | "stylist";
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const sp = await searchParams;
  // her market, the one she signed in from: it decides the phone shape, the areas she can
  // pick, the currency her prices are in and where the map opens
  const jar = await cookies();
  const market = jar.get(COUNTRY_COOKIE)?.value ?? "EG";
  const country = countryOf(market);
  const areas = districtsForCountry(market);

  // the type belongs to the number: a customer account cannot turn into a stylist one
  if (user.role === "CUSTOMER") {
    return (
      <div className="mx-auto min-h-dvh w-full max-w-[430px] px-[22px] pb-10">
        <div className="flex items-center gap-2.5 pt-4">
          <Link href="/account" className="flex tap44 h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card shadow-soft">
            <IconBack size={15} />
          </Link>
          <div className="min-w-0">
            <h1 className="font-kufi text-[16px] font-bold"><T ar="سجّلي ككوافيرة" /></h1>
          </div>
        </div>
        <div className="mt-4 rounded-[20px] bg-card p-3.5 shadow-card">
          <p className="text-[13px] leading-relaxed font-bold text-ink2">
            <T ar="الرقم اللي مسجّلة بيه حساب عميلة، ومش ينفع نفس الرقم يبقى كوافيرة كمان. لو عايزة تشتغلي على Touch، سجّلي برقم تاني ككوافيرة حرة." />
          </p>
          <div className="mt-3">
            <BtnLink href="/login?type=stylist"><T ar="سجّلي برقم تاني ككوافيرة" /></BtnLink>
          </div>
          <div className="mt-2 text-center text-[13px] font-semibold text-muted">
            <Link href="/account" className="font-bold text-rosedeep"><T ar="رجوع لحسابك" /></Link>
          </div>
        </div>
      </div>
    );
  }

  const salon = await db.salon.findUnique({
    where: { ownerId: user.id },
    include: { services: { orderBy: { sortOrder: "asc" } } },
  });
  if (salon && salon.status !== "REJECTED") redirect("/join/stylist/status");
  // which application this is: her saved row is the truth once it exists, and before that
  // it is the type she picked when she signed up
  // her saved row is the truth once it exists; before that it is the link she came in on, so
  // /join/salon always shows the salon form and /join/stylist always shows hers
  const providerType = salon ? (salon.type === "INDIVIDUAL" ? "stylist" : "salon") : kind;

  const salonDefaults =
    salon && providerType === "salon"
      ? {
          name: salon.name,
          nameEn: salon.nameEn ?? "",
          tagline: salon.tagline,
          taglineEn: salon.taglineEn ?? "",
          district: salon.district,
          whatsapp: salon.whatsapp,
          phone: salon.phone ?? "",
          cover: salon.coverPhoto,
          photos: salon.photos,
          rows: salon.services.map((s) => ({ name: s.name, price: String(s.price / 100), min: String(s.durationMin) })),
          address: salon.address,
          lat: salon.lat,
          lng: salon.lng,
        }
      : undefined;

  const defaults = salon
    ? {
        name: salon.name,
        district: salon.district,
        whatsapp: salon.whatsapp,
        bio: salon.bio ?? "",
        address: salon.address,
        lat: salon.lat,
        lng: salon.lng,
        specialties: salon.specialties,
        photos: salon.photos,
        avatarUrl: salon.avatarUrl,
        servicePlace: salon.servicePlace,
        services: salon.services.map((s) => ({ name: s.name, price: String(s.price / 100), min: String(s.durationMin) })),
      }
    : undefined;

  return (
    <div className="mx-auto min-h-dvh w-full max-w-[430px] pb-8">
      <div className="flex items-center gap-2.5 px-[22px] pt-4">
        <Link href="/account" className="flex tap44 h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card shadow-soft">
          <IconBack size={15} />
        </Link>
        <div className="min-w-0">
          <h1 className="font-kufi text-[16px] font-bold">
            {providerType === "salon" ? <T ar="سجّلي صالونك" /> : <T ar="سجّلي ككوافيرة" />}
          </h1>
          <p className="text-[13px] font-semibold text-muted">
            {providerType === "salon" ? <T ar="صالونك لوحده، بخدماته وأسعاره" /> : <T ar="شغلك لوحده، بمواعيدك وأسعارك" />}
          </p>
        </div>
      </div>

      <div className="mx-[22px] mt-3 rounded-[20px] bg-gradient-to-br from-blush2 to-[#F7E4E4] p-3.5">
        <div className="text-[13px] leading-relaxed font-bold text-ink2">
          {providerType === "salon" ? (
            <T ar="عندك صالون؟ سجّلي بياناته وصوره وخدماته وأسعاره، ولما نوافق على صفحته هيظهر للعميلات في البحث ويتفتحلك لوحة تحكم بمواعيده." />
          ) : (
            <T ar="بتشتغلي لحسابك؟ سجّلي بياناتك وصور شغلك وأسعارك، ولما نوافق على صفحتك هتظهر للعميلات في البحث ويتفتحلك لوحة تحكم بمواعيدك." />
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[13px] font-extrabold text-rosedeep">
          <span className="rounded-full bg-white/80 px-2 py-1">
            {providerType === "salon" ? <T ar="العميلة بتدفع في الصالون" /> : <T ar="العميلة بتدفعلك في الآخر" />}
          </span>
          <span className="rounded-full bg-white/80 px-2 py-1">
            <T ar="Touch مش بتاخد من العميلة حاجة" />
          </span>
        </div>
      </div>

      <div className="mt-3">
        {providerType === "salon" ? (
          <SalonForm
            draftScope={user.id}
            serverError={sp.error && ERRORS[sp.error] ? ERRORS[sp.error] : undefined}
            defaults={salonDefaults}
            country={market}
            areas={areas}
            currency={country.currency}
            center={country.center}
            zoom={country.zoom}
          />
        ) : (
          <StylistForm
            draftScope={user.id}
            serverError={sp.error && ERRORS[sp.error] ? ERRORS[sp.error] : undefined}
            defaults={defaults}
            allowedPlaces={allowedPlaces()}
            country={market}
            areas={areas}
            currency={country.currency}
            center={country.center}
            zoom={country.zoom}
          />
        )}
      </div>
    </div>
  );
}
