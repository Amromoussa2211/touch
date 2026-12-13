import Link from "next/link";
import { OfferForm } from "@/components/offer-form";
import { T } from "@/components/t";
import { IconBack } from "@/components/icons";

export const dynamic = "force-dynamic";

export default function NewOffer() {
  return (
    <>
      <div className="flex items-center gap-2 px-[22px] pt-5">
        <Link href="/owner/offers" className="flex h-8 w-8 items-center justify-center rounded-xl bg-card text-ink shadow-soft">
          <IconBack size={14} />
        </Link>
        <h1 className="font-kufi text-[17px] font-bold"><T ar="عرض جديد" /></h1>
      </div>
      <div className="mt-3">
        <OfferForm mode="new" />
      </div>
    </>
  );
}
