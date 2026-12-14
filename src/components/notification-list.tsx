"use client";

import { agoIn } from "@/lib/format";
import {
  IconBell,
  IconCalendar,
  IconCard,
  IconCash,
  IconCheck,
  IconChevronLeft,
  IconClock,
  IconClose,
  IconReceipt,
  IconStar,
  IconStore,
  IconUser,
  IconUsers,
} from "./icons";
import { useLocale } from "./t";
import { translate } from "@/lib/i18n";

export type NotificationItem = {
  id: string;
  title: string;
  titleEn: string | null;
  body: string;
  bodyEn: string | null;
  href: string | null;
  icon: string | null;
  readAt: string | null;
  sortAt: string;
};

function iconFor(key: string | null, size = 16) {
  switch (key) {
    case "calendar":
      return <IconCalendar size={size} />;
    case "clock":
      return <IconClock size={size} />;
    case "star":
      return <IconStar size={size} />;
    case "users":
      return <IconUsers size={size} />;
    case "store":
      return <IconStore size={size} />;
    case "cash":
      return <IconCash size={size} />;
    case "receipt":
      return <IconReceipt size={size} />;
    case "check":
      return <IconCheck size={size} />;
    case "close":
      return <IconClose size={size} />;
    case "card":
      return <IconCard size={size} />;
    case "user":
      return <IconUser size={size} />;
    default:
      return <IconBell size={size} />;
  }
}

/**
 * One row is one thing that happened, and tapping it opens the screen it is
 * about.
 *
 * The row is a plain anchor and nothing here cancels it: no preventDefault, no
 * client-side router push, no server action in the click path. Marking it read is
 * a fire-and-forget POST that rides along with the navigation. Anything richer
 * than this can (and did) swallow the tap, leaving the reader stuck on the list.
 */
export function NotificationList({ items }: { items: NotificationItem[] }) {
  const locale = useLocale();

  function touch(item: NotificationItem) {
    if (item.readAt) return;
    try {
      void fetch("/api/notifications/read", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: item.id }),
        keepalive: true,
      });
    } catch {
      /* the row stays unread; the tap still opens what it was about */
    }
  }

  return (
    <div className="space-y-2 px-[22px]">
      {items.map((item) => {
        const unread = !item.readAt;
        const title = locale === "en" && item.titleEn ? item.titleEn : item.title;
        const body = locale === "en" && item.bodyEn ? item.bodyEn : item.body;
        const target = typeof item.href === "string" && item.href.startsWith("/") ? item.href : null;
        const cls = `flex w-full items-start gap-3 rounded-2xl p-3 text-right shadow-soft transition ${
          unread ? "bg-card" : "bg-card/55"
        }`;
        const inner = (
          <>
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                unread ? "bg-blush text-rosedeep" : "bg-blush2 text-muted"
              }`}
            >
              {iconFor(item.icon)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-start gap-1.5">
                {unread ? <i className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-rose" /> : null}
                <span className={`min-w-0 flex-1 text-[13px] leading-snug ${unread ? "font-extrabold text-ink" : "font-bold text-soft"}`}>
                  {title}
                </span>
              </span>
              <span className="mt-0.5 block text-[13px] font-semibold leading-snug text-muted">{body}</span>
              <span className="mt-1 block text-[13px] font-semibold text-soft">{agoIn(new Date(item.sortAt), locale)}</span>
            </span>
            {target ? <IconChevronLeft size={12} className="mt-2 shrink-0 text-muted" /> : null}
          </>
        );

        return target ? (
          <a key={item.id} href={target} onClick={() => touch(item)} aria-label={title} className={cls}>
            {inner}
          </a>
        ) : (
          <div key={item.id} aria-label={title} className={cls}>
            {inner}
          </div>
        );
      })}
      {items.length === 0 ? (
        <div className="rounded-2xl bg-card p-6 text-center text-[13px] font-semibold text-muted shadow-soft">
          {translate(locale, "مفيش إشعارات لسه. أول ما يحصل حاجة هتلاقيها هنا.")}
        </div>
      ) : null}
    </div>
  );
}
