import Link from "next/link";
import { db } from "@/lib/db";
import { ProductForm } from "@/components/product-form";
import { T } from "@/components/t";

export const dynamic = "force-dynamic";

export default async function NewProductAdmin() {
  const salons = await db.salon.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" }, take: 200 });
  return (
    <div className="pb-4">
      <div className="flex items-center gap-3 px-[22px] pt-5">
        <Link href="/admin/products" className="grid tap44 h-9 w-9 place-items-center rounded-full bg-white/10 text-white/70">‹</Link>
        <h1 className="font-kufi text-[18px] font-bold"><T ar="منتج جديد" /></h1>
      </div>
      <p className="mt-1 px-[22px] text-[13px] font-semibold text-white/45">
        <T ar="لو خليته «Touch (منتج المنصة)» يظهر في صفحة المتجر للعميلات، ولو اخترت صالون يظهر في صفحة الصالون بس." />
      </p>
      <div className="mx-[22px] mt-3 overflow-hidden rounded-2xl bg-card pt-4 text-ink shadow-soft">
        <ProductForm mode="new" salons={salons} />
      </div>
    </div>
  );
}
