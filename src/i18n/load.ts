import 'server-only'

import fs from 'node:fs'
import path from 'node:path'
import { parseCsv } from './parseCsv'
import {
  DEFAULT_LOCALE,
  LOCALES,
  SUPPORTED_LOCALE_CODES,
  type LocaleCode,
} from './config'
import type { AllDictionaries, LocaleDictionary } from './types'

/**
 * Server-only CSV loader.
 *
 * Reads `src/i18n/translations.csv` once per process (module-level cache)
 * and exposes:
 *   - `getAllDictionaries()` — full set of locale dictionaries
 *   - `getDictionary(locale)` — one locale's dictionary (with fallback merged in)
 *
 * Why server-only:
 *   - We don't want to ship the raw CSV / Node `fs` to the browser.
 *   - The client gets the parsed JSON dictionaries via the `I18nProvider`'s
 *     initial props — no client-side fetch, no client-side parse.
 *
 * Why module-level cache:
 *   - The CSV doesn't change at runtime. Parsing it once and reusing is
 *     fine on Node (Vercel) and OK-but-cold on Cloudflare Workers (one
 *     parse per isolate, which still amortises across many requests).
 *   - If the file is edited in dev, `next dev` blows away the module
 *     graph on save, so the cache is naturally invalidated. No watcher
 *     code needed here.
 *
 * Cross-platform note:
 *   - Vercel / Node: `fs.readFileSync` from `process.cwd()` works directly.
 *   - Cloudflare Workers via OpenNext: `nodejs_compat` (already enabled in
 *     `wrangler.jsonc`) makes `node:fs` available, and OpenNext bundles
 *     files referenced by `fs.readFileSync` with literal paths into the
 *     Worker's filesystem. The `path.join(process.cwd(), …)` pattern
 *     resolves to the bundled location at runtime.
 *   - If a future platform doesn't support `node:fs` at all, swap this
 *     module for one that imports the CSV as a build-time string literal
 *     (e.g. via a `?raw` import). Nothing else in the system would change.
 */

const CSV_PATH = path.join(process.cwd(), 'src', 'i18n', 'translations.csv')

let cached: AllDictionaries | null = null

/**
 * Build all locale dictionaries from the CSV. Idempotent and cached.
 *
 * Behaviour on malformed CSV:
 *   - If the file is missing → returns empty dictionaries for every locale.
 *     The app still renders; every t() call falls through to the raw key.
 *     We log a single warning to `console.error` and move on. (This makes
 *     a broken deploy survivable rather than a hard crash.)
 *   - If a locale column is missing from the header → that locale's
 *     dictionary is left empty. Fallback chain kicks in at lookup time.
 *   - If a row has fewer cells than headers → missing cells are treated
 *     as undefined (untranslated).
 *   - If a row has MORE cells than headers → extra cells are ignored.
 *   - If the first column isn't "key" → still works, we use index 0 as
 *     the key column regardless, but we warn once.
 */
export function getAllDictionaries(): AllDictionaries {
  if (cached) return cached

  let csvText: string
  try {
    csvText = fs.readFileSync(CSV_PATH, 'utf-8')
  } catch (err) {
    // Genuinely unexpected — the file should always exist in a deployed
    // build. We log once and return empty dictionaries so the app still
    // renders (every t() falls through to the raw key, which devs will
    // notice immediately).
    console.error(
      `[i18n] Failed to read translations CSV at ${CSV_PATH}:`,
      err
    )
    cached = buildEmptyDictionaries()
    return cached
  }

  const rows = parseCsv(csvText)
  if (rows.length === 0) {
    cached = buildEmptyDictionaries()
    return cached
  }

  const [headerRow, ...dataRows] = rows
  const headers = headerRow.map((h) => h.trim())

  if (headers[0] !== 'key') {
    // Soft warning — we proceed regardless, treating column 0 as the key.
    console.error(
      `[i18n] Expected first CSV column to be "key", got "${headers[0]}". Continuing anyway.`
    )
  }

  // Map each supported locale code → the column index in the CSV that
  // holds its translations. -1 means "this locale isn't in the CSV yet"
  // and we'll leave its dictionary empty (fallback chain handles it).
  const localeColIndex = new Map<LocaleCode, number>()
  for (const code of SUPPORTED_LOCALE_CODES) {
    const idx = headers.indexOf(code)
    localeColIndex.set(code, idx)
    if (idx === -1) {
      console.error(
        `[i18n] Locale "${code}" is declared in config.ts but has no column in translations.csv. Its dictionary will be empty.`
      )
    }
  }

  // Build per-locale mutable accumulators. We freeze them at the end so the
  // public API matches the readonly type contract.
  const accumulators: Record<string, Record<string, string>> = {}
  for (const code of SUPPORTED_LOCALE_CODES) {
    accumulators[code] = {}
  }

  for (let r = 0; r < dataRows.length; r++) {
    const row = dataRows[r]
    const rawKey = row[0]
    if (rawKey === undefined) continue
    const key = rawKey.trim()
    if (!key) continue // skip blank-key rows silently — common when editing in Excel

    for (const code of SUPPORTED_LOCALE_CODES) {
      const col = localeColIndex.get(code)
      if (col === undefined || col === -1) continue
      const cell = row[col]
      // `undefined` and `''` both mean "no translation" for fallback
      // purposes — but we treat them differently here so a translator who
      // explicitly wants an empty string (e.g. for a punctuation override)
      // can still set one. Rule:
      //   undefined  → key is absent from this locale's dictionary
      //   ''         → key is present with empty value
      // The lookup function in `useTranslation` then chooses whether
      // empty strings should fall back; current policy = yes, they fall
      // back to default locale, since a blank UI string is almost always
      // a missed translation rather than an intentional one. If you ever
      // want intentional blanks, the place to change is `t()`, not here.
      if (cell !== undefined) {
        accumulators[code][key] = cell
      }
    }
  }

  // Freeze for export-time immutability. Object.freeze is shallow but
  // we only ever read values, never mutate them.
  const out: Record<string, LocaleDictionary> = {}
  for (const code of SUPPORTED_LOCALE_CODES) {
    out[code] = Object.freeze(accumulators[code])
  }
  cached = Object.freeze(out) as AllDictionaries
  return cached
}

/**
 * Get a single locale's dictionary, with the default locale's entries
 * merged in as fallbacks (default locale entries are overlaid by the
 * requested locale's entries — i.e. requested locale wins).
 *
 * This is the shape the I18nProvider receives. It's NOT what we send to
 * the client across the network — that would baseline every locale with
 * the default's strings and inflate payload size. Instead, the provider
 * receives `AllDictionaries` (separate per-locale entries) and runs the
 * fallback chain at lookup time.
 *
 * Exposed here for any server component that wants to render one
 * specific locale's string without going through React context (e.g.
 * metadata, structured data, plain-text email subject lines).
 */
export function getDictionary(locale: LocaleCode): LocaleDictionary {
  const all = getAllDictionaries()
  const fallback = all[DEFAULT_LOCALE] ?? {}
  const primary = all[locale] ?? {}
  // Spread order matters: fallback first, then primary on top.
  return Object.freeze({ ...fallback, ...primary })
}

function buildEmptyDictionaries(): AllDictionaries {
  const out: Record<string, LocaleDictionary> = {}
  for (const { code } of LOCALES) {
    out[code] = Object.freeze({})
  }
  return Object.freeze(out) as AllDictionaries
}
