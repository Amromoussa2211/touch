import type { Metadata } from "next";
import { db } from "@/lib/db";
import { providerStats } from "@/lib/queries";
import { Landing } from "./landing";

export const metadata: Metadata = {
  title: "لمسة — احجزي صالونك من موبايلك",
  description: "صالونات وسبا قريبة منك في ٤ دول. احجزي الخدمة والكوافيرة والميعاد، والتأكيد على واتساب.",
};

export default async function LandingPage() {
  // the numbers on the page come from the database, not from a slide
  const [{ providers, countries }, rating] = await Promise.all([
    providerStats(),
    db.salon.aggregate({
      where: { status: "APPROVED", hiddenFromSearch: false, isSuspended: false, OR: [{ ownerId: null }, { owner: { isActive: true } }] },
      _avg: { rating: true },
    }),
  ]);
  return <Landing providers={providers} countries={countries} rating={Number((rating._avg.rating ?? 4.8).toFixed(1))} />;
}
