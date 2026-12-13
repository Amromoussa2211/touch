import { unstable_cache } from "next/cache";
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
const wheelOptionsCached = unstable_cache(
  async () => {
    const salonWhere = { status: "APPROVED" as const, hiddenFromSearch: false, isSuspended: false, country: "EG" as const };
    const nameTerms = WHEEL_SEGMENTS.flatMap((s) => (s.match ?? []).map((m) => m));
    // two aggregates, no service rows: per salon+category (salon count and the
    // cheapest price) and the handful of name-matched services the wheel names
    const [byCat, byName] = await Promise.all([
      db.service.groupBy({
        by: ["salonId", "category"],
        where: { isActive: true, salon: salonWhere },
        _min: { price: true },
      }),
      nameTerms.length
        ? db.service.findMany({
            where: { isActive: true, salon: salonWhere, OR: nameTerms.map((m) => ({ name: { contains: m, mode: "insensitive" as const } })) },
            select: { salonId: true, name: true, category: true, price: true },
          })
        : Promise.resolve([] as { salonId: string; name: string; category: string; price: number }[]),
    ]);

    const out: WheelOption[] = [];
    for (const seg of WHEEL_SEGMENTS) {
      let salons = 0;
      let from = 0;
      if (seg.match?.length) {
        const hit = byName.filter((s) => matchesSegment(seg, s));
        salons = new Set(hit.map((s) => s.salonId)).size;
        if (hit.length) from = Math.min(...hit.map((s) => s.price));
      } else if (seg.cat) {
        const hit = byCat.filter((c) => c.category === seg.cat);
        salons = new Set(hit.map((c) => c.salonId)).size;
        const mins = hit.map((c) => c._min.price).filter((p): p is number => typeof p === "number");
        if (mins.length) from = Math.min(...mins);
      }
      if (salons < MIN_PROVIDERS) continue;
      out.push({ ...seg, salons, from });
    }
    return out;
  },
  ["wheel-options"],
  { revalidate: 120, tags: ["salons"] },
);

export async function wheelOptions(): Promise<WheelOption[]> {
  return wheelOptionsCached();
}
