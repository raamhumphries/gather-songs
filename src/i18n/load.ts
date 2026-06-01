import 'server-only'

import { parseCsv } from './parseCsv'
import { TRANSLATIONS_CSV } from './translations.generated'
import {
  DEFAULT_LOCALE,
  LOCALES,
  SUPPORTED_LOCALE_CODES,
  type LocaleCode,
} from './config'
import type { AllDictionaries, LocaleDictionary } from './types'

/**
 * Server-only translation loader.
 *
 * v0.11.54 read `translations.csv` from disk at runtime via
 * `fs.readFileSync(process.cwd() + '/src/i18n/translations.csv')`. That
 * worked locally and on Vercel-style Node deploys but failed silently
 * on Cloudflare Workers via OpenNext — `process.cwd()` is `/` there and
 * the source CSV isn't on the runtime filesystem. The defensive
 * `try/catch` swallowed the ENOENT and returned empty dictionaries,
 * which made every `t()` call fall through to the raw-key fallback.
 * Production users saw `nav.discover_songs` instead of `גלה שירים`.
 *
 * v0.11.55 removes the runtime filesystem dependency entirely. The CSV
 * content is now embedded in `translations.generated.ts` as a string
 * literal at build time (by `scripts/build-translations.mjs`, which
 * runs automatically via the `prebuild` / `predev` hooks in
 * package.json). The bundle works identically on every platform that
 * runs JavaScript — Workers, Vercel, Netlify, Node, Bun, Deno.
 *
 * Exposes:
 *   - `getAllDictionaries()` — full set of locale dictionaries
 *   - `getDictionary(locale)` — one locale's dictionary with default-
 *      locale entries merged in as fallbacks
 *
 * `server-only` is still used because the parsing step is wasteful on
 * the client (the client receives the already-parsed dictionaries via
 * I18nProvider's `dictionaries` prop). It is NOT used because we touch
 * the filesystem — we no longer do.
 */

let cached: AllDictionaries | null = null

/**
 * Build all locale dictionaries from the embedded CSV. Idempotent and
 * cached at module scope for the lifetime of the process / Worker
 * isolate.
 *
 * Behaviour on malformed CSV (degraded but survivable):
 *   - If a locale column is missing from the header → that locale's
 *     dictionary is left empty. Fallback chain kicks in at lookup time.
 *   - If a row has fewer cells than headers → missing cells are treated
 *     as undefined (untranslated).
 *   - If a row has MORE cells than headers → extra cells are ignored.
 *   - If the first column isn't `key` → we still treat index 0 as the
 *     key column and emit a single console.error warning.
 *
 * The hard-fail case (empty CSV, no rows at all) returns empty dicts so
 * the app still renders; every t() call falls through to the raw key,
 * which is at least debuggable.
 */
export function getAllDictionaries(): AllDictionaries {
  if (cached) return cached

  const rows = parseCsv(TRANSLATIONS_CSV)
  if (rows.length === 0) {
    cached = buildEmptyDictionaries()
    return cached
  }

  const [headerRow, ...dataRows] = rows
  const headers = headerRow.map((h) => h.trim())

  if (headers[0] !== 'key') {
    console.error(
      `[i18n] Expected first CSV column to be "key", got "${headers[0]}". Continuing anyway.`
    )
  }

  // Map each supported locale code → its column index in the CSV.
  // -1 means "this locale isn't in the CSV yet" and the dictionary
  // stays empty (fallback chain handles it).
  const localeColIndex = new Map<LocaleCode, number>()
  for (const code of SUPPORTED_LOCALE_CODES) {
    const idx = headers.indexOf(code)
    localeColIndex.set(code, idx)
    if (idx === -1) {
      console.error(
        `[i18n] Locale "${code}" is declared in config.ts but has no column ` +
        `in translations.csv. Its dictionary will be empty.`
      )
    }
  }

  // Per-locale mutable accumulators, frozen at the end.
  const accumulators: Record<string, Record<string, string>> = {}
  for (const code of SUPPORTED_LOCALE_CODES) {
    accumulators[code] = {}
  }

  for (let r = 0; r < dataRows.length; r++) {
    const row = dataRows[r]
    const rawKey = row[0]
    if (rawKey === undefined) continue
    const key = rawKey.trim()
    if (!key) continue // skip blank-key rows silently (common when editing in Excel)

    for (const code of SUPPORTED_LOCALE_CODES) {
      const col = localeColIndex.get(code)
      if (col === undefined || col === -1) continue
      const cell = row[col]
      // Rule:
      //   undefined  → key is absent from this locale's dictionary
      //   ''         → key is present with explicit empty value
      // The lookup function in I18nProvider treats '' as a fallback
      // trigger (so a blank UI string falls through to the default
      // locale), which is the right policy 99% of the time. If we ever
      // need a way to express an intentional blank, the place to change
      // is the `t()` function in I18nProvider, not here.
      if (cell !== undefined) {
        accumulators[code][key] = cell
      }
    }
  }

  const out: Record<string, LocaleDictionary> = {}
  for (const code of SUPPORTED_LOCALE_CODES) {
    out[code] = Object.freeze(accumulators[code])
  }
  cached = Object.freeze(out) as AllDictionaries
  return cached
}

/**
 * Get a single locale's dictionary with the default locale's entries
 * merged in as fallbacks. Used by server components that want one
 * specific string without going through React Context.
 *
 * Spread order matters: default first, then primary on top — the
 * requested locale wins where it has a translation, falls back where
 * it doesn't.
 */
export function getDictionary(locale: LocaleCode): LocaleDictionary {
  const all = getAllDictionaries()
  const fallback = all[DEFAULT_LOCALE] ?? {}
  const primary = all[locale] ?? {}
  return Object.freeze({ ...fallback, ...primary })
}

function buildEmptyDictionaries(): AllDictionaries {
  const out: Record<string, LocaleDictionary> = {}
  for (const { code } of LOCALES) {
    out[code] = Object.freeze({})
  }
  return Object.freeze(out) as AllDictionaries
}
