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

## 19 Dec 2026: 604 → 474, and the meter learned three shapes it could not see

The receipts, the shop statuses and the notification labels were never untranslated. They
carry their own English next to each Arabic value, and the scanner only knew one shape of
that (`title` / `titleEn`). It now also recognises:

- `k` / `ke` — the receipt rows, an Arabic label with its English beside it;
- `{ ar, en }` — the status and label tables in `lib/shop.ts` and friends;
- `"عربي · English"` — one literal that is already both languages, printed as it stands.

That removed 64 false positives (604 → 540 on its own). The rest of the drop is real work:
the photo-review queue, the money sign rule and the corrected legal text, all with English
entries in `dictionary.ts`.

**Now: 474.** Biggest remaining files, all owner or admin: `join/stylist/*` (48, the signup
forms customers fill in), `api/export` (26, CSV headers — a file, not a screen),
`lib/shop-actions` (25, server messages), `owner/hours` (23), `owner/page` (22),
`lib/legal` (17, the long paragraphs), `admin/salons` (32 across three files).

## The meter we use now (17 Dec 2026, second version)

The app translates at render, so "Arabic in the source" is not the gap — "Arabic with no English
entry in `src/lib/dictionary.ts`" is. `scripts/scan-i18n.mjs` collects every Arabic string literal and
JSX text node outside comments and checks it against the dictionary:

```bash
node scripts/scan-i18n.mjs --total              # the number alone
node scripts/scan-i18n.mjs                      # per file, biggest first
node scripts/scan-i18n.mjs --file app/help/page.tsx   # the missing strings in one file
```

It still counts template literals and a few code fragments as strings, so it over-counts slightly.
It does not count data (salon, service and city names come from the database).

**17 Dec 2026, end of the day: 1,128 → 604.**

The scanner was taught one more rule: a file that carries its own English next to each Arabic value
(`titleEn` / `bodyEn` siblings, as `lib/notifications.ts` does) is already bilingual and is not
counted. That removed 68 false positives and made the number 666 before the admin batch below.

**Customer screens, batch 1 + 2 (17 Dec 2026): 1,128 → 932** (196 entries: help centre, account,
booking detail, reschedule, bookings, orders, push prompt, photo input, salon page, shop, checkout,
reminders, reviews, offer form, product form, near-me, cards, notifications, sign-out). What is left
in the customer files is template literals, which are already handled inline with `locale === "en"`.

Next, in order: `app/landing/landing.tsx` 191, `lib/notifications.ts` 62, `lib/legal.ts` 55, the admin
screens, the owner screens.

## The first meter (kept for the record)

## The meter we use now

`scripts/scan-i18n.mjs` counts Arabic string literals and JSX text nodes in the source that do not go
through `<T ar="…"/>`, `translate(locale, …)` or `pick(locale, …)`:

```bash
node scripts/scan-i18n.mjs          # per file, biggest first
node scripts/scan-i18n.mjs --total  # the number alone
```

**Measured 17 Dec 2026: 1,505 — and that number is not the work.** Spot-checking it showed most of
what it counts is already translated at render: the nav labels, `SectionHead title/action`, `Empty
text` and the welcome screen's rows are plain strings in arrays and props that are wrapped in
`<T ar={…}/>` where they are drawn. Those files are done, the scanner cannot see it, and chasing the
number would have meant editing working code. The scanner is kept as a rough floor; the real list
comes from opening each screen in English and reading it. It is a proxy, not a render walk: it over-counts strings that are
stored in arrays/objects and rendered later through `<T ar={…}/>` (the help centre's FAQ does this),
and it under-counts anything that reaches the screen as a value from the database. Treat the number
as a trend meter — it must fall every batch — and check each finished screen by rendering it in
English before calling it done.

Biggest files today: `app/landing/landing.tsx` 235, `lib/notifications.ts` 89,
`app/join/stylist/stylist-form.tsx` 65, `lib/legal.ts` 56, `app/join/stylist/salon-form.tsx` 52.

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
