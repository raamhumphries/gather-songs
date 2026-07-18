/**
 * src/test/landing-i18n-keys.test.ts  (v0.11.84)
 *
 * Guards the i18n contract between the landing composition
 * (`src/c/home/LandingComposition.tsx`) and the translations CSV.
 * The composition references 26 `landing.*` keys — this test asserts
 * each one is present in the CSV with both a Hebrew and an English
 * value.
 *
 * # What this catches
 *
 * - A key is renamed in the composition but not in the CSV (or vice
 *   versa). `t()` would silently return the raw key string; users see
 *   `landing.tile.map.title` instead of `מפת יוצרים`.
 * - A row in the CSV loses its `he` or `en` value during editing.
 * - Someone deletes a key thinking it's unused.
 *
 * # What this does NOT catch
 *
 * - Wrong content in a value (Hebrew string that says the wrong
 *   thing). That's a translation-review concern, not a build-time
 *   invariant.
 * - Runtime rendering. The composition is a server component; we test
 *   the data contract, not the JSX output.
 *
 * # Why we parse the CSV file directly (not the generated .ts)
 *
 * The CSV is the source of truth per the build-translations script
 * comment. Testing the CSV directly catches problems earlier in the
 * pipeline than testing the generated file would (where a codegen
 * bug could theoretically mask a source problem).
 */

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const CSV_PATH = path.resolve(__dirname, '..', 'i18n', 'translations.csv')

// Every key `LandingComposition` (and `SectionTile` transitively) reads
// via `t()`. Kept in sync with the composition by hand — if a key is
// added there, add it here. Deliberately verbose so the test failure
// message points at the exact missing key.
const REQUIRED_KEYS: readonly string[] = [
  'landing.hero_brand',
  'landing.hero_slogan',
  'landing.tile.map.title',
  'landing.tile.map.desc',
  'landing.tile.map.detail',
  'landing.tile.net.title',
  'landing.tile.net.desc',
  'landing.tile.net.detail',
  'landing.tile.upload.title',
  'landing.tile.upload.desc',
  'landing.tile.upload.detail',
  'landing.tile.write.title',
  'landing.tile.write.desc',
  'landing.tile.write.detail',
  'landing.tile.songs.title',
  'landing.tile.songs.desc',
  'landing.tile.songs.detail',
  'landing.tile.deals.title',
  'landing.tile.deals.desc',
  'landing.tile.deals.detail',
  'landing.tile.about.title',
  'landing.tile.about.desc',
  'landing.tile.about.detail',
  'landing.tile.contact.title',
  'landing.tile.contact.desc',
  'landing.tile.contact.detail',
]

describe('landing.* i18n keys (v0.11.84)', () => {
  const csv = readFileSync(CSV_PATH, 'utf-8')

  it('CSV loads and looks like a translations file', () => {
    // Sanity: the file has a header and at least a few thousand
    // characters. Guards against a truncated file.
    expect(csv.startsWith('\uFEFFkey,he,en') || csv.startsWith('key,he,en'))
      .toBe(true)
    expect(csv.length).toBeGreaterThan(10_000)
  })

  it.each(REQUIRED_KEYS)('CSV contains key: %s', (key) => {
    // Every non-header row starts with the key followed by a comma.
    // Matching "key," at line start is sufficient — CSV quoting only
    // affects VALUES, not the key column, so the key never contains a
    // comma of its own.
    const linePrefix = `\n${key},`
    expect(
      csv.includes(linePrefix),
      `translations.csv is missing key "${key}" — did LandingComposition ` +
      `reference a key that was never added to the CSV, or was the key ` +
      `renamed on one side but not the other?`,
    ).toBe(true)
  })

  it('every landing.* key has non-empty Hebrew and English values', () => {
    // We stop at the FIRST empty field problem so the failure names
    // the specific offending key rather than dumping the whole list.
    for (const key of REQUIRED_KEYS) {
      const startIdx = csv.indexOf(`\n${key},`)
      if (startIdx === -1) continue // presence covered by the it.each above
      const eolIdx = csv.indexOf('\n', startIdx + 1)
      const line = csv.slice(startIdx + 1, eolIdx === -1 ? undefined : eolIdx)

      // Split the CSV row respecting simple double-quote wrapping. We
      // don't need a full RFC-4180 parser here — just enough to detect
      // "the he column is empty" or "the en column is empty".
      const fields = parseSimpleCsvRow(line)
      expect(
        fields.length,
        `row for "${key}" doesn't have 3 fields — got ${fields.length}: ${JSON.stringify(fields)}`,
      ).toBe(3)
      expect(
        fields[1].trim().length,
        `Hebrew value for "${key}" is empty`,
      ).toBeGreaterThan(0)
      expect(
        fields[2].trim().length,
        `English value for "${key}" is empty`,
      ).toBeGreaterThan(0)
    }
  })
})

/**
 * Minimal CSV row splitter. Handles double-quote wrapping for values
 * that contain commas, and the `""` escape for a literal double quote
 * inside a quoted value. Sufficient for the shape of this project's
 * translations.csv — do not repurpose without checking edge cases.
 */
function parseSimpleCsvRow(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cur += ch
      }
    } else {
      if (ch === '"') {
        inQuotes = true
      } else if (ch === ',') {
        out.push(cur)
        cur = ''
      } else {
        cur += ch
      }
    }
  }
  out.push(cur)
  return out
}
