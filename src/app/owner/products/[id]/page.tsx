import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/session";
import { ownerSalon } from "@/lib/queries";
import { db } from "@/lib/db";
import { ProductForm } from "@/components/product-form";
import { T } from "@/components/t";
import { IconBack } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const user = (await currentUser())!;
  const salon = (await ownerSalon(user.id))!;
  const { id } = await params;
  const p = await db.product.findFirst({ where: { id, salonId: salon.id } });
  if (!p) notFound();
  return (
    <>
      <div className="flex items-center gap-2 px-[22px] pt-5">
        <Link href="/owner/products" className="flex h-8 w-8 items-center justify-center rounded-xl bg-card text-ink shadow-soft">
          <IconBack size={14} />
        </Link>
        <div>
          <h1 className="font-kufi text-[17px] font-bold"><T ar="تعديل منتج" /></h1>
          <div className="text-[13px] font-semibold text-muted">{p.name}</div>
        </div>
      </div>
      <div className="mt-3">
        <ProductForm
          mode="edit"
          salons={[]}
          values={{
            id: p.id, name: p.name, nameEn: p.nameEn ?? "", description: p.description,
            descriptionEn: p.descriptionEn ?? "", price: p.price, stock: p.stock,
            category: p.category, image: p.image, isActive: p.isActive, salonId: p.salonId,
          }}
        />
      </div>
    </>
  );
}
