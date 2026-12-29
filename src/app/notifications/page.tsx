import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser, homeFor } from "@/lib/session";
import { customerPendingCount } from "@/lib/queries";
import { hasPushSubscription, listNotifications, unreadCount } from "@/lib/notifications";
import { markAllRead, clearRead } from "@/lib/notification-actions";
import { db } from "@/lib/db";
import { AdminNav, CustomerNav, OwnerNav } from "@/components/nav";
import { NotificationList, type NotificationItem } from "@/components/notification-list";
import { PushPrompt } from "@/components/push-prompt";
import { T } from "@/components/t";
import { getLocale } from "@/lib/locale";
import { translate } from "@/lib/i18n";

export const dynamic = "force-dynamic";

/**
 * The notifications list: what happened, who it was about and when, newest first.
 * Opening a row marks it read and goes where it points; the bell in the header
 * counts exactly what is still unread here.
 */
export default async function NotificationsPage() {
  const user = await currentUser();
  if (!user) redirect("/welcome");
  const locale = await getLocale();

  const dark = user.role === "SUPER_ADMIN";
  const [rows, unread, pushOn] = await Promise.all([
    listNotifications(user.id).catch(() => []),
    unreadCount(user.id),
    hasPushSubscription(user.id),
  ]);

  const items: NotificationItem[] = rows.map((r) => ({
    id: r.id,
    title: r.title,
    titleEn: r.titleEn,
    body: r.body,
    bodyEn: r.bodyEn,
    href: r.href,
    icon: r.icon,
    readAt: r.readAt ? r.readAt.toISOString() : null,
    sortAt: r.sortAt.toISOString(),
  }));

  // looking at the list no longer clears the badge by itself: it used to mark everything read
  // on load, so the unread state could never be seen and the button had nothing to do
  const readCount = items.filter((i) => i.readAt).length;

  // the bottom nav is the same one the rest of the app shows, with its own badge
  const nav =
    user.role === "SUPER_ADMIN" ? (
      <AdminNav />
    ) : user.role === "SALON_OWNER" ? (
      <OwnerNav
        pending={await db.booking.count({ where: { salon: { ownerId: user.id }, status: "PENDING" } })}
      />
    ) : (
      <CustomerNav pending={await customerPendingCount(user.id)} />
    );

  return (
    <div
      className={`mx-auto min-h-dvh w-full max-w-[430px] pb-[108px] ${dark ? "dark-bg text-white" : ""}`}
    >
      <div className="flex items-center gap-3 px-[22px] pt-4">
        <Link
          href={homeFor(user.role)}
          aria-label={translate(locale, "رجوع")}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full shadow-soft ${dark ? "bg-white/10 text-white" : "bg-card text-ink"}`}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <h1 className="min-w-0 flex-1 truncate font-kufi text-[19px] font-bold">
          <T ar="الإشعارات" />
          {unread > 0 ? (
            <span className="num mr-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose px-1 align-middle text-[13px] font-extrabold text-rosefg">
              {unread}
            </span>
          ) : null}
        </h1>
        {unread > 0 ? (
          <form action={markAllRead}>
            <button className={`shrink-0 text-[13px] font-bold ${dark ? "text-white/70" : "text-rosedeep"}`}>
              <T ar="علّمي الكل كمقروء" />
            </button>
          </form>
        ) : null}
        {readCount > 0 ? (
          <form action={clearRead}>
            <button className={`shrink-0 text-[13px] font-bold ${dark ? "text-white/45" : "text-muted"}`}>
              <T ar="امسحي المقروء" />
            </button>
          </form>
        ) : null}
      </div>

      <PushPrompt publicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} subscribed={pushOn} audience={user.role === "SUPER_ADMIN" ? "admin" : user.role === "SALON_OWNER" ? "owner" : "customer"} />

      <div className="mt-3">
        <NotificationList items={items} />
      </div>

      {nav}
    </div>
  );
}
