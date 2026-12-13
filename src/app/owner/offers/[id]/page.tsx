import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/session";
import { ownerSalon } from "@/lib/queries";
import { db } from "@/lib/db";
import { OfferForm } from "@/components/offer-form";
import { T } from "@/components/t";
import { IconBack } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function EditOffer({ params }: { params: Promise<{ id: string }> }) {
  const user = (await currentUser())!;
  const salon = (await ownerSalon(user.id))!;
  const { id } = await params;
  const o = await db.offer.findFirst({ where: { id, salonId: salon.id } });
  if (!o) notFound();
  return (
    <>
      <div className="flex items-center gap-2 px-[22px] pt-5">
        <Link href="/owner/offers" className="flex h-8 w-8 items-center justify-center rounded-xl bg-card text-ink shadow-soft">
          <IconBack size={14} />
        </Link>
        <h1 className="font-kufi text-[17px] font-bold"><T ar="تعديل عرض" /></h1>
      </div>
      <div className="mt-3">
        <OfferForm mode="edit" values={{ id: o.id, title: o.title, subtitle: o.subtitle, badge: o.badge, isActive: o.isActive }} />
      </div>
    </>
  );
}
