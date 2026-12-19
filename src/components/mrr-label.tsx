import { T } from "@/components/t";
import { Price } from "@/components/l10n";
import type { PlatformMrr } from "@/lib/mrr";

/**
 * The one sentence that explains the MRR number: what it counts, and at what price.
 *
 * Every screen that shows MRR prints this, so the home card, the revenue model and the
 * subscription list cannot describe the same amount three different ways. When the rows
 * carry more than one price the multiplication is left out, because a count times a price
 * that is not every row's price is the arithmetic that made two screens disagree.
 */
export function MrrLabel({ mr }: { mr: PlatformMrr }) {
  if (mr.activePaying === 0) return <T ar="مفيش اشتراك نشط الشهر ده" />;
  return (
    <>
      <span className="num">{mr.activePaying}</span> <T ar="اشتراك نشط" />
      {mr.price != null ? (
        <>
          {" "}
          <T ar="×" /> <Price p={mr.price} />
        </>
      ) : null}
    </>
  );
}
