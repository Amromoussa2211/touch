import Link from "next/link";
import { currentUser } from "@/lib/session";
import { ownerSalon } from "@/lib/queries";
import { ProductForm } from "@/components/product-form";
import { T } from "@/components/t";
import { IconBack } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function NewProduct() {
  const user = (await currentUser())!;
  const salon = (await ownerSalon(user.id))!;
  return (
    <>
      <div className="flex items-center gap-2 px-[22px] pt-5">
        <Link href="/owner/products" className="flex h-8 w-8 items-center justify-center rounded-xl bg-card text-ink shadow-soft">
          <IconBack size={14} />
        </Link>
        <div>
          <h1 className="font-kufi text-[17px] font-bold"><T ar="منتج جديد" /></h1>
          <div className="text-[13px] font-semibold text-muted">{salon.name}</div>
        </div>
      </div>
      <div className="mt-3">
        <ProductForm mode="new" salons={[]} />
      </div>
    </>
  );
}
