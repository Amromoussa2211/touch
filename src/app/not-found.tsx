/**
 * A page that does not exist, or a link that pointed at something removed.
 * The app's own voice rather than the framework's English 404.
 */
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="grid h-16 w-16 place-items-center rounded-full bg-blush text-[26px]">🦋</div>
      <h1 className="font-kufi text-[19px] font-bold text-ink">الصفحة دي مش موجودة</h1>
      <p className="text-[13px] font-semibold text-muted">
        يمكن اللينك قديم، أو الصفحة اتشالت. من هنا تقدري ترجعي للبحث أو لحجوزاتك.
      </p>
      <div className="mt-2 flex w-full flex-col gap-2">
        <a href="/" className="grid h-11 w-full place-items-center rounded-xl bg-accent text-[14px] font-bold text-white">
          الرئيسية
        </a>
        <a href="/search" className="grid h-11 w-full place-items-center rounded-xl border border-line bg-card text-[14px] font-bold text-soft">
          ابحثي عن صالون
        </a>
      </div>
    </div>
  );
}
