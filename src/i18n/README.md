# i18n — Localization Infrastructure

> Introduced in v0.11.54.
> This folder contains the entire localization stack. Editing translations
> means editing **one file**: `translations.csv`.

---

## TL;DR for translators

1. Open `translations.csv` in any editor (Excel, Google Sheets, VS Code).
2. Each row is a translation key. Each column is a language.
3. Edit the cell, save the file, redeploy. Done.

> ⚠️ **Editing in Excel? Save with UTF-8 encoding.**
> The file starts with a UTF-8 BOM (the bytes `EF BB BF`) so that Excel
> auto-detects UTF-8 when opening it — Hebrew shows correctly on first
> open. **But Excel's default Save As format is the local Windows codepage,
> not UTF-8.** When you save, pick **"CSV UTF-8 (Comma delimited) (*.csv)"**,
> not plain "CSV (Comma delimited)". Saving as the latter will silently
> turn every Hebrew character into mojibake.
>
> Safer options if Excel keeps tripping you up:
>   - **Google Sheets** — always UTF-8. File → Download → CSV.
>   - **VS Code** — opens and saves UTF-8 by default. The bottom-right
>     status bar shows the active encoding; click it if it ever reads
>     anything other than `UTF-8`.
>   - **LibreOffice Calc** — opens with an encoding dialog where you
>     can explicitly pick "UTF-8".
>
> The runtime parser strips the BOM automatically, so its presence is
> invisible to the rest of the codebase.

---

## File map

```
src/i18n/
├── translations.csv         ← SOURCE OF TRUTH. Edit this.
├── parseCsv.ts              CSV parser (RFC 4180-ish, ~80 lines, zero deps)
├── config.ts                Supported locales + per-locale metadata
├── types.ts                 TypeScript shapes for parsed data
├── load.ts                  SERVER-ONLY. Reads + parses + caches the CSV
├── getLocale.ts             SERVER-ONLY. Reads the active-locale cookie
├── setLocale.ts             Server Action: writes the cookie + revalidates
├── I18nProvider.tsx         React Context provider + useTranslation() hook
├── LanguageSelector.tsx     UI: segmented control for switching languages
└── README.md                You are here.
```

## CSV format

```csv
key,he,en
common.app_name,Gather Songs,Gather Songs
common.save,שמור,Save
nav.discover_songs,גלה שירים,Discover Songs
```

- Header row: first column is always `key`. Every following column is a
  locale code (ISO 639-1 lowercase) — `he`, `en`, future `ar`, `ru`, etc.
- One row per translation key. Keys are dot-separated namespaces
  (`nav.discover_songs`, `common.save`) — flat strings, not nested
  objects. Lookup is O(1).
- Values containing commas, newlines, or double-quotes must be
  double-quoted per RFC 4180. Embedded `"` is escaped as `""`. Example:
  `key1,"value with, comma","value with ""quotes"""`.
- Empty cells = "not translated yet". The runtime falls back to the
  default locale and, finally, to the raw key (so missing translations
  are visible to developers and reviewers).

## Lookup logic (the fallback chain)

`t('some.key')` does this in order:

1. Look up `some.key` in the active locale's dictionary.
2. If the entry is missing OR empty → look up in the default locale (`he`).
3. If still missing OR empty → return the literal string `"some.key"`.

The visible-key fallback is a feature, not a bug. It surfaces missing
translations in QA and dev, beats every "translation missing" banner
in practice, and never breaks layout.

## Adding a new language

3 steps. No code changes outside this folder.

1. **Add a column to `translations.csv`** whose header is the new locale
   code (e.g. `ar`). Fill in as many cells as you have ready; leave the
   rest empty and they'll fall back to Hebrew automatically.
2. **Add an entry to `LOCALES` in `config.ts`**:
   ```ts
   { code: 'ar', label: 'العربية', nativeLabel: 'العربية', dir: 'rtl' },
   ```
3. **Run the build.** That's it. The LanguageSelector picks the new
   language up automatically. The root layout already sets `<html dir>`
   from the locale metadata, so RTL/LTR direction switches with the
   language.

If the new language should become the default for first-time visitors,
also change `DEFAULT_LOCALE` in `config.ts`.

## How the active locale is chosen

The active locale is the **`gather_locale` cookie** value if it's set
to a supported code; otherwise it's `DEFAULT_LOCALE` (Hebrew).

- The cookie is written by `setLocaleAction` (a Server Action invoked
  from the LanguageSelector). It's `SameSite=lax`, `Max-Age=1y`, not
  HttpOnly.
- We deliberately do NOT auto-detect from `Accept-Language` — see the
  comment block in `getLocale.ts` for the reasoning (TL;DR: Israeli
  users on English-defaulted machines should not be silently flipped to
  English).

## Server flow on each request

```
src/app/layout.tsx (Server Component)
   │
   ├── await getCurrentLocale()        ← reads cookie
   ├── const dictionaries = getAllDictionaries()   ← cached after first call
   ├── const { dir } = getLocaleMeta(locale)
   │
   └── returns:
       <html lang={locale} dir={dir}>
         <body>
           <I18nProvider initialLocale={locale} dictionaries={dictionaries}>
             {children}
           </I18nProvider>
         </body>
       </html>
```

## Client usage

```tsx
'use client'
import { useTranslation } from '@/i18n/I18nProvider'

export function Example() {
  const { t, locale, dir } = useTranslation()
  return <button>{t('common.save')}</button>
}
```

Server components don't use the hook — they can call `getDictionary(locale)`
from `load.ts` directly if they need a single string, or just pass
translations down as props.

## Why CSV (and not JSON, .ts, gettext, ICU, ...)?

- **CSV is the only format every translator already knows.** Excel,
  Google Sheets, LibreOffice — all open it natively, with the columns
  visually aligned. JSON requires a developer for every typo.
- **One file = one diff.** PRs that change wording show every locale's
  change side-by-side. No file-sprawl of `messages.he.json`,
  `messages.en.json`, ...
- **Trivial to extend.** Add a column, you have a language.
- **Trivial to lint.** A 30-line script can flag missing cells across
  locales. We haven't shipped one yet — `cat translations.csv | awk -F,
  'NF != 3'` is good enough for now.

The trade-off we accept: CSV has no native support for ICU MessageFormat
(pluralisation, gender, list formatting). When we eventually need those,
the value column can hold an ICU pattern and the t() function can call
into `intl-messageformat`. The CSV-as-source decision survives that.
