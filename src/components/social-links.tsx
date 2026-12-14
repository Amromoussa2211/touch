"use client";

import { IconFacebook, IconGlobe, IconInstagram, IconMail, IconTikTok, IconWhatsApp, IconX } from "@/components/icons";
import { translate } from "@/lib/i18n";
import { useLocale } from "./t";

/**
 * The salon's own channels, on the back of her card: one row per channel she
 * actually filled in, a filled badge with that platform's mark and the handle or
 * address beside it. In the RTL layout the badge sits at the right edge and the
 * text runs leftwards from it. The row itself is the link.
 *
 * Badges carry the platform's own colour where that colour still reads against
 * the card; X has no such colour that survives a dark card, so it and the two
 * channels without a brand (email, website) use the theme's ink with an inverted
 * mark instead. Marks are 3:1 or better against their badge, labels are 12:1.
 *
 * Everything that depends on the server environment - the WhatsApp link is built
 * from the deploy's support number - arrives as `whatsappHref`, so this file stays
 * a plain client component and never reads a value the browser cannot see.
 */

type SalonContact = {
  whatsappHref: string;
  email?: string | null;
  website?: string | null;
  instagram?: string | null;
  tiktok?: string | null;
  xHandle?: string | null;
  facebook?: string | null;
};

type Chip = {
  key: string;
  label: string;
  href: string;
  /** brand colour for the badge; absent means "use the theme's ink" */
  brand?: string;
  icon: (p: { size?: number }) => React.ReactNode;
};

/** "@layla.beauty", "layla.beauty", "fb.com/layla.beauty" or a full profile URL all become one handle */
function handle(raw: string) {
  return raw
    .trim()
    .replace(/^https?:\/\/(www\.)?/i, "")
    .replace(/^(instagram|tiktok|x|twitter|facebook|fb)\.com\//i, "")
    .replace(/^@/, "")
    .replace(/\/$/, "");
}

function webUrl(raw: string) {
  const v = raw.trim();
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

export function SocialLinks({ salon }: { salon: SalonContact }) {
  const locale = useLocale();
  const chips: Chip[] = [];

  if (salon.instagram) {
    const h = handle(salon.instagram);
    chips.push({ key: "instagram", label: `@${h}`, href: `https://instagram.com/${h}`, brand: "#E1306C", icon: (p) => <IconInstagram {...p} /> });
  }
  if (salon.tiktok) {
    const h = handle(salon.tiktok);
    chips.push({ key: "tiktok", label: `@${h}`, href: `https://tiktok.com/@${h}`, brand: "#FE2C55", icon: (p) => <IconTikTok {...p} /> });
  }
  if (salon.facebook) {
    const h = handle(salon.facebook);
    chips.push({ key: "facebook", label: `fb.com/${h}`, href: `https://facebook.com/${h}`, brand: "#1877F2", icon: (p) => <IconFacebook {...p} /> });
  }
  if (salon.xHandle) {
    const h = handle(salon.xHandle);
    chips.push({ key: "x", label: `@${h}`, href: `https://x.com/${h}`, icon: (p) => <IconX {...p} /> });
  }
  chips.push({ key: "whatsapp", label: translate(locale, "واتساب"), href: salon.whatsappHref, brand: "#1FA855", icon: (p) => <IconWhatsApp {...p} /> });
  if (salon.email) {
    chips.push({ key: "email", label: salon.email, href: `mailto:${salon.email}`, icon: (p) => <IconMail {...p} /> });
  }
  if (salon.website) {
    chips.push({ key: "website", label: handle(salon.website), href: webUrl(salon.website), icon: (p) => <IconGlobe {...p} /> });
  }

  return (
    <div className="mt-3">
      <div className="mb-2 text-[13px] font-bold text-muted">{translate(locale, "تابعيها")}</div>
      <div className="space-y-2.5">
        {chips.map((c) => {
          const Mark = c.icon;
          return (
            <a
              key={c.key}
              href={c.href}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="flex items-center gap-2.5 text-[13.5px] font-semibold text-ink2"
            >
              {/* the mark is painted explicitly, not inherited: a missing utility class in
                  a given build used to leave it brand-coloured on a brand-coloured badge */}
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${c.brand ? "" : "bg-ink"}`}
                style={c.brand ? { backgroundColor: c.brand, color: "#fff" } : { color: "var(--color-blush)" }}
                aria-hidden="true"
              >
                <Mark size={16} />
              </span>
              <span dir="ltr" className="truncate">{c.label}</span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
