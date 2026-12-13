import { setLocale } from "@/lib/locale-actions";
import { I18N_READY, type Locale } from "@/lib/i18n";

export function LocaleSwitch({ locale, back, dark }: { locale: Locale; back: string; dark?: boolean }) {
  if (!I18N_READY) return null;
  const other: Locale = locale === "ar" ? "en" : "ar";
  return (
    <form action={setLocale}>
      <input type="hidden" name="locale" value={other} />
      <input type="hidden" name="back" value={back} />
      <button
        type="submit"
        aria-label={locale === "ar" ? "Switch to English" : "التبديل للعربية"}
        className={`flex h-7 items-center gap-1 rounded-full px-2 text-[13px] font-extrabold ${
          dark ? "bg-white/10 text-white/80" : "bg-card text-soft shadow-soft"
        }`}
      >
        {other === "en" ? "EN" : "عربي"}
      </button>
    </form>
  );
}
