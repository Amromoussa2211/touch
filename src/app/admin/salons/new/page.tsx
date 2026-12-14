import Link from "next/link";
import { SalonForm } from "../salon-form";
import { T } from "@/components/t";

export default function NewSalon() {
  return (
    <div className="pb-4">
      <div className="flex items-center gap-3 px-[22px] pt-5">
        <Link href="/admin/salons" className="grid tap44 h-9 w-9 place-items-center rounded-full bg-white/10 text-white/70">
          ‹
        </Link>
        <h1 className="font-kufi text-[18px] font-bold"><T ar="صالون جديد" /></h1>
      </div>
      <p className="mt-1 px-[22px] text-[13px] font-semibold text-white/45">
        <T ar="أول ما تحفظ، الصالون يظهر في اللوحة وفي البحث والتطبيق على طول." />
      </p>
      <SalonForm mode="new" />
    </div>
  );
}
