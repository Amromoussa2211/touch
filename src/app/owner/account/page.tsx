import { redirect } from "next/navigation";

/**
 * The obvious URL, pointed at the real screen.
 *
 * The owner navigation only registers five tabs, so /owner/bookings, /owner/store,
 * /owner/account and /stylist used to be genuine 404s for an owner who typed them.
 * A redirect answers with the screen they meant instead of a dead end.
 */
export const dynamic = "force-dynamic";

export default function Page() {
  redirect("/owner/subscription");
}
