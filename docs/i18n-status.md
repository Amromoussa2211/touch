# AR/EN status (measured, not estimated)

The numbers below were measured by `scripts/scan-i18n.mjs`, which loaded every screen in English,
walked the rendered text nodes, filtered out real data (salon / customer / service / staff / offer
names, which stay Arabic on purpose) and counted what was still Arabic. That scanner was removed in
the cleanup PR, so the count is the last measurement, not something the repo can reproduce today:

```bash
NEXT_PUBLIC_I18N_READY=1 npm run build
NEXT_PUBLIC_I18N_READY=1 npm start
# then walk the English screens and count the Arabic by hand
```

**Baseline after the first pass: 1,596 untranslated strings across 21 screens.**

## What is already done

- locale cookie + `LocaleProvider` + `<T ar="…"/>`; `<html lang dir>` flips to `en` / `ltr`
- 225 of 236 UI strings in `src/lib/dictionary.ts`
- every screen is `force-dynamic` (a prerendered page would freeze the language)
- the language switch exists but is **hidden**: `I18N_READY` in `src/lib/i18n.ts` is off until the
  scan reaches zero, so nobody sees a half-translated screen

## What the remaining strings are (in order of size)

1. **Money** — `formatEGP` returns `"350 ج.م"`. Needs a `<Price piasters>` component that reads the
   locale from context, and the ~60 call sites switched from `{formatEGP(x)}` to `<Price … />`.
2. **Dates and times** — `Intl` is pinned to Arabic ("السبت 12 ديسمبر", "7:15 م"). Needs `Intl` with
   `en-GB` when the locale is English (also fixes `fmt` in `format.ts`).
3. **Labels held in objects/arrays** — booking statuses, subscription states, role names, category
   chips, nav tab labels. These bypass `<T>` because they are passed as values.
4. **Props** — `TopBar title/sub`, `SectionHead title/action`, `Empty text` (translate inside the
   shared component so every screen is covered at once).
5. **Long paragraphs** in the admin explainer screens (already translated in the dictionary; they
   need to be wrapped like the rest).
6. **English overflow check** — after coverage, screenshot every screen in English and look for
   clipped or overflowing lines (the design is tight at 390px).

## Definition of done

The Arabic count reaches `0`, every screen has an English screenshot that was looked at,
then `I18N_READY` flips to true and the switch ships.
