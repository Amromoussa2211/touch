import Link from "next/link";
import { IconBell } from "./icons";

/**
 * The bell in the app header: how many things happened that this person has not
 * opened yet. It sits in the header on the home screen of each role, and the
 * count is the same number the list shows.
 */
export function NotificationBell({
  count,
  href = "/notifications",
  dark = false,
  compact = false,
}: {
  count: number;
  href?: string;
  dark?: boolean;
  compact?: boolean;
}) {
  const badge = count > 9 ? "9+" : String(count);
  return (
    <Link
      href={href}
      aria-label="الإشعارات"
      className={`relative flex shrink-0 items-center justify-center rounded-full shadow-soft ${
        compact ? "h-[34px] w-[34px]" : "h-[38px] w-[38px]"
      } ${dark ? "bg-white/10 text-white/80" : "bg-card text-ink"}`}
    >
      {count > 0 ? (
        <i className="num absolute -top-1 -left-0.5 z-10 flex h-4 min-w-4 items-center justify-center rounded-full border-[1.6px] border-white bg-rose px-1 text-[13px] font-extrabold not-italic text-rosefg">
          {badge}
        </i>
      ) : null}
      <IconBell size={compact ? 15 : 17} />
    </Link>
  );
}
