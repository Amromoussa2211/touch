"use client";

import { useTransition } from "react";
import { deleteProduct } from "@/lib/shop-actions";
import { T } from "./t";

export function DeleteProduct({ id, name }: { id: string; name: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (!window.confirm(`تحذفي «${name}» من المتجر؟ لو المنتج ده اتطلب قبل كده، هيختفي بس ومش هيتمسح عشان الطلبات القديمة تفضل سليمة.`)) return;
        start(() => void deleteProduct(id));
      }}
      className="tap44 h-[30px] shrink-0 rounded-lg bg-dangersoft px-2 text-[13px] font-bold text-danger disabled:opacity-50"
    >
      {pending ? <T ar="بيتشال…" /> : <T ar="حذف" />}
    </button>
  );
}
