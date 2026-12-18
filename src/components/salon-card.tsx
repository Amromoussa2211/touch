import { Photo } from "@/components/photo";
import Link from "next/link";
import { Rate, Pill } from "./ui";
import { IconHeart, IconWhatsApp } from "./icons";
import { prettyPhone } from "@/lib/format";
import { telHrefFor, waLinkFor } from "@/lib/whatsapp";
import { formatEGP } from "@/lib/money";
import { T } from "@/components/t";
import { Price } from "@/components/l10n";

export type CardSalon = {
  slug: string;
  name: string;
  type: "SALON" | "SPA" | "INDIVIDUAL";
  district: string;
  coverPhoto: string;
  avatarUrl?: string | null;
  logoLetter: string;
  rating: number;
  reviewCount: number;
  distanceKm: number;
  priceFrom: number;
  currency?: string;
  phone?: string | null;
  whatsapp?: string | null;
  openUntil: string;
  services: { name: string; category: string }[];
};

const catLabel: Record<string, string> = {
  NAILS: "منيكير",
  LASHES: "رموش",
  HAIR: "شعر",
  MAKEUP: "مكياج",
  SPA: "سبا",
};

/** only a freelance stylist shows her own number, and only when she has one */
function contact(salon: CardSalon) {
  if (salon.type !== "INDIVIDUAL") return null;
  // one number per stylist: the printed number and the button read the same field
  const number = salon.whatsapp || salon.phone;
  if (!number) return null;
  // her own line, decided by the record's type rather than by what the number looks like
  return { phone: number, wa: waLinkFor(salon.type, number, "أهلاً، عايزة أستفسر عن الخدمات") };
}

/** a person's own photo when she has one, the venue cover otherwise */
function face(salon: CardSalon) {
  return (salon.type === "INDIVIDUAL" && salon.avatarUrl) || salon.coverPhoto;
}

export function BigSalonCard({ salon }: { salon: CardSalon }) {
  const cats = [...new Set(salon.services.map((s) => s.category))];
  const first = salon.services[0]?.category ?? "NAILS";
  const extra = Math.max(0, salon.services.length - 3);
  return (
    <Link href={`/salon/${salon.slug}`} className="block rounded-[22px] bg-card shadow-soft">
      <div className="relative h-[100px] overflow-hidden rounded-t-[22px]">
        <Photo src={face(salon)} alt={salon.name} fill sizes="(max-width: 430px) 100vw, 430px" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[rgba(58,34,41,.58)] via-[rgba(58,34,41,.12)] to-transparent" />
        <div className="absolute right-2.5 top-2 flex h-[25px] w-[25px] items-center justify-center rounded-full bg-white/90">
          <IconHeart size={12} />
        </div>
      </div>
      <div className="relative px-3.5 pb-3">
        <div className="absolute -top-[23px] right-3.5 flex h-[46px] w-[46px] items-center justify-center rounded-[15px] bg-card p-[3px] shadow-[0_8px_18px_-9px_rgba(58,34,41,.5)]">
          <i className="flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br from-rosesoft to-rosedeep font-kufi text-[15px] font-bold not-italic text-white">
            {salon.name.trim().slice(0, 1)}
          </i>
        </div>
        <div className="flex items-start justify-between pt-2.5 pl-0 pr-[58px]">
          <div className="min-w-0">
            <h4 className="truncate text-[14px] font-bold">{salon.name}</h4>
            <div className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-muted">
              <Rate value={salon.rating} size={10} />
              <span className="num">{salon.reviewCount} <T ar="تقييم" /></span>
              <span className="inline-block h-[3px] w-[3px] rounded-full bg-[#D6C0C4]" />
              {/* the area, so the card says where it is and not only how far */}
              <span className="truncate"><T ar={salon.district} /></span>
              <span className="inline-block h-[3px] w-[3px] rounded-full bg-[#D6C0C4]" />
              <span className="num">{salon.distanceKm} <T ar="كم" /></span>
            </div>
          </div>
          <div className="shrink-0 pt-0.5 text-left">
            <b className="block whitespace-nowrap text-[13px] font-extrabold text-rosedeep"><T ar="من" /> <Price p={salon.priceFrom} currency={(salon.currency ?? "EGP") as any} /></b>
            <span className="text-[13px] font-semibold text-muted"><T ar="لـ" /> {catLabel[first] ? <T ar={catLabel[first]} /> : <T ar="خدمة" />}</span>
          </div>
        </div>
        <div className="mt-2.5 flex gap-1.5">
          {cats.slice(0, 3).map((c) => (
            <span key={c} className="rounded-lg bg-blush px-2 py-1 text-[13px] font-bold text-soft">
              {catLabel[c] ? <T ar={catLabel[c]} /> : c}
            </span>
          ))}
          {extra > 0 ? (
            <span className="rounded-lg bg-blush px-2 py-1 text-[13px] font-bold text-soft">+{extra} <T ar="خدمات" /></span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}

export function CompactSalonCard({ salon }: { salon: CardSalon }) {
  const cats = [...new Set(salon.services.map((s) => s.category))].slice(0, 2);
  return (
    <Link href={`/salon/${salon.slug}`} className="flex gap-3 rounded-[18px] bg-card p-2 shadow-soft">
      <div className="relative h-[64px] w-[64px] shrink-0 overflow-hidden rounded-xl">
        <Photo src={face(salon)} alt={salon.name} width={64} height={64} sizes="64px" className="h-full w-full object-cover" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <h4 className="text-[13px] leading-tight font-bold">{salon.name}</h4>
            <Rate value={salon.rating} size={9} />
          </div>
          <b className="shrink-0 whitespace-nowrap text-[13px] font-extrabold text-rosedeep"><T ar="من" /> <Price p={salon.priceFrom} currency={(salon.currency ?? "EGP") as any} /></b>
        </div>
        <div className="mt-1.5 truncate text-[13px] font-semibold text-muted">
          {cats.map((c) => <span key={c}><T ar={catLabel[c] ?? c} /> · </span>)}
          <T ar={salon.district} /> · {salon.distanceKm} <T ar="كم" /></div>
      </div>
    </Link>
  );
}

export function ResultRow({ salon }: { salon: CardSalon }) {
  const cats = [...new Set(salon.services.map((s) => s.category))].slice(0, 3);
  const reach = contact(salon);
  return (
    <div className="flex gap-2.5 rounded-[19px] bg-card p-2 shadow-soft">
    <Link href={`/salon/${salon.slug}`} className="flex min-w-0 flex-1 gap-2.5">
      <div className="h-[70px] w-[70px] shrink-0 overflow-hidden rounded-[14px] bg-blush2">
        <Photo src={face(salon)} alt={salon.name} width={70} height={70} sizes="70px" className="h-full w-full object-cover" />
      </div>
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex items-center gap-1.5">
          <b className="text-[13px] leading-tight font-bold">{salon.name}</b>
          {salon.reviewCount > 0 ? <Rate value={salon.rating} size={10} /> : null}
        </div>
        <div className="mt-0.5 truncate text-[13px] font-semibold text-muted">{cats.map((c) => <span key={c}><T ar={catLabel[c] ?? c} /> · </span>)}</div>
        {/* the badge, the area and the price each get their own line: they used to share one
            row, and on a narrow card the badge sat on top of the price */}
        <div className="mt-1 flex flex-wrap items-center gap-1 text-[13px] leading-tight font-semibold text-muted">
          {salon.type === "INDIVIDUAL" ? <Pill tone="rose"><T ar="بتيجي لك البيت" /></Pill> : <Pill tone="green"><T ar="مفتوح" /></Pill>}
          <span className="min-w-0 truncate"><T ar={salon.district} /></span>
          {salon.type === "INDIVIDUAL" ? null : <><span className="text-[#D6C0C4]">·</span> <span className="num">{salon.distanceKm}</span> <T ar="كم" /></>}
        </div>
        <div className="mt-1 flex items-center justify-between gap-2">
          <b className="num shrink-0 whitespace-nowrap text-[13px] font-extrabold text-rosedeep"><T ar="من" /> <Price p={salon.priceFrom} currency={(salon.currency ?? "EGP") as any} /></b>
        </div>
      </div>
    </Link>
    {reach ? (
      <div className="flex shrink-0 flex-col justify-center gap-1">
        <a
          href={reach.wa}
          target="_blank"
          rel="noreferrer"
          aria-label="WhatsApp"
          className="flex h-[30px] w-[30px] items-center justify-center rounded-xl bg-oksoft text-ok"
        >
          <IconWhatsApp size={13} />
        </a>
        <a href={telHrefFor(salon.type, reach.phone)} dir="ltr" className="num flex h-[30px] items-center justify-center rounded-xl bg-blush px-1 text-[11px] font-bold text-ink2">
          {prettyPhone(reach.phone)}
        </a>
      </div>
    ) : null}
    </div>
  );
}
