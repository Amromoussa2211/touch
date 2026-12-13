import { db } from "./db";

/**
 * The spin-the-wheel categories.
 *
 * The wheel is a discovery toy, never an offer: every segment is a permanent
 * service family that already exists in the catalogue, and the segments shown on
 * the wheel are the ones the database can actually fill right now. Nothing here
 * carries a discount, a code or an expiry, so a segment can never go stale.
 *
 * `cat` filters on Service.category; `match` filters on the service name. Both are
 * read by the search listing too, so "Continue" lands on the same services the
 * wheel promised.
 */
export type WheelSegment = {
  key: string;
  ar: string;
  en: string;
  /** short label on the wheel itself, one line per array entry */
  arLines: string[];
  enLines: string[];
  color: string;
  cat?: "NAILS" | "LASHES" | "HAIR" | "MAKEUP" | "SPA";
  match?: string[];
};

/** a segment only earns a slice when this many approved providers can fill it */
export const MIN_PROVIDERS = 2;

export const WHEEL_SEGMENTS: WheelSegment[] = [
  { key: "lashes", ar: "رموش", en: "Lashes", arLines: ["رموش"], enLines: ["Lashes"], color: "#BE5F72", cat: "LASHES" },
  { key: "hair", ar: "شعر", en: "Hair", arLines: ["شعر"], enLines: ["Hair"], color: "#9E4457", cat: "HAIR" },
  { key: "makeup", ar: "مكياج", en: "Makeup", arLines: ["مكياج"], enLines: ["Makeup"], color: "#A9762A", cat: "MAKEUP" },
  { key: "nails", ar: "ضوافر", en: "Nails", arLines: ["ضوافر"], enLines: ["Nails"], color: "#6E7A55", cat: "NAILS" },
  { key: "massage", ar: "مساج", en: "Massage", arLines: ["مساج"], enLines: ["Massage"], color: "#55603F", match: ["مساج"] },
  { key: "skincare", ar: "عناية بالبشرة", en: "Skincare", arLines: ["عناية", "بالبشرة"], enLines: ["Skincare"], color: "#7C4B69", match: ["فيشل", "بشرة", "عناية"] },
  // below the bar today: one provider offers a cream bath, so it has no slice
  { key: "cream-bath", ar: "حمام كريم", en: "Cream bath", arLines: ["حمام كريم"], enLines: ["Cream bath"], color: "#B08A57", match: ["حمام كريم"] },
];

export function segmentByKey(key?: string | null) {
  return WHEEL_SEGMENTS.find((s) => s.key === key);
}

/** the same rule as `matchesSegment`, as a Prisma filter on Service */
export function serviceWhere(seg: WheelSegment) {
  const where: any = { isActive: true };
  if (seg.cat) where.category = seg.cat;
  if (seg.match?.length) where.OR = seg.match.map((m) => ({ name: { contains: m, mode: "insensitive" } }));
  return where;
}

/** the rule in JS, for the availability pass below */
export function matchesSegment(seg: WheelSegment, svc: { category: string; name: string }) {
  if (seg.cat && svc.category !== seg.cat) return false;
  if (seg.match?.length && !seg.match.some((m) => svc.name.includes(m))) return false;
  return true;
}

export type WheelOption = WheelSegment & { salons: number; from: number };

/**
 * The wheel, derived from the catalogue: only segments with at least MIN_PROVIDERS
 * approved, visible providers behind them. If a category loses providers it drops
 * off the wheel on its own, and comes back when enough of them return.
 */
export async function wheelOptions(): Promise<WheelOption[]> {
  const services = await db.service.findMany({
    where: {
      isActive: true,
      salon: { status: "APPROVED", hiddenFromSearch: false, isSuspended: false, country: "EG" },
    },
    select: { salonId: true, category: true, name: true, price: true },
  });

  const out: WheelOption[] = [];
  for (const seg of WHEEL_SEGMENTS) {
    const hit = services.filter((s) => matchesSegment(seg, s));
    const salons = new Set(hit.map((s) => s.salonId)).size;
    if (salons < MIN_PROVIDERS) continue;
    out.push({
      ...seg,
      salons,
      from: Math.min(...hit.map((s) => s.price)),
    });
  }
  return out;
}
