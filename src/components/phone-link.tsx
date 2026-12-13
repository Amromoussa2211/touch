"use client";

import { IconPhone } from "@/components/icons";

/**
 * A phone number as a contact row: handset icon, number, and the whole row dials.
 *
 * The icon is a phone, not a map pin: a pin next to a number reads as an address.
 * Tapping stops at the row so the salon card behind it does not flip while the
 * dialer opens.
 */
export function PhoneLink({
  href,
  displayNumber,
  className = "",
  iconClassName = "",
}: {
  href: string;
  displayNumber: string;
  className?: string;
  iconClassName?: string;
}) {
  return (
    <a
      href={href}
      onClick={(e) => e.stopPropagation()}
      className={className}
    >
      <IconPhone size={12} className={iconClassName} />
      <span dir="ltr" className="num">{displayNumber}</span>
    </a>
  );
}
