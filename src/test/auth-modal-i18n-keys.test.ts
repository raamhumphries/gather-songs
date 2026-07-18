/**
 * src/test/auth-modal-i18n-keys.test.ts  (v0.11.85)
 *
 * Guards the i18n contract between AuthModal's new signup-confirmation
 * recovery UI (`src/c/auth/AuthModal.tsx`) and the translations CSV.
 * v0.11.85 introduced four new `auth.*` keys plus a reworded existing
 * one — this test asserts each is present in the CSV with both a
 * Hebrew and an English value.
 *
 * # What this catches
 *
 * - A key referenced from AuthModal is missing in the CSV — the modal
 *   would render the raw key string ("auth.resend_email_button")
 *   instead of localized copy.
 * - Someone deletes a key thinking it's unused.
 * - A row loses its `he` or `en` value during CSV editing.
 *
 * # What this does NOT catch
 *
 * - Wrong copy in a value (translation-review concern).
 * - Runtime rendering / interaction. The resend button's actual
 *   behaviour depends on `supabase.auth.resend()`, which is tested by
 *   Supabase — not by this project's pure-text i18n contract layer.
 *
 * # Pattern
 *
 * Same shape as `landing-i18n-keys.test.ts` (v0.11.84) — the project's
 * established way of guarding an i18n contract without pulling in a
 * React rendering library. When
 * `@testing-library/react` lands (deferred item as of v0.11.84), a
 * higher-fidelity rendering test can replace this.
 */

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const CSV_PATH = path.resolve(__dirname, '..', 'i18n', 'translations.csv')

// Every key AuthModal references for the v0.11.85 confirmation-pending
// UI + the reworded existing success message. Kept in sync with the
// component by hand. Deliberately verbose so the failure message names
// the exact missing key.
const REQUIRED_KEYS: readonly string[] = [
  // Reworded in v0.11.85 — was "check your inbox and click the link";
  // now "we sent to the address you entered; open it and click the
  // link to complete registration". Still present (not deleted), just
  // updated. The contract is that it EXISTS with non-empty values;
  // the content is a translation-review concern.
  'auth.success_email_confirm',
  // New in v0.11.85
  'auth.check_spam_hint',
  'auth.resend_email_button',
  'auth.resend_email_sending',
  'auth.resend_email_sent',
  'auth.resend_email_error',
]

describe('AuthModal confirmation-pending i18n keys (v0.11.85)', () => {
  const csv = readFileSync(CSV_PATH, 'utf-8')

  it('CSV loads and looks like a translations file', () => {
    expect(csv.startsWith('\uFEFFkey,he,en') || csv.startsWith('key,he,en'))
      .toBe(true)
    expect(csv.length).toBeGreaterThan(10_000)
  })

  it.each(REQUIRED_KEYS)('CSV contains key: %s', (key) => {
    // Matching "\nkey," is sufficient — CSV quoting only affects
    // VALUES, not the key column.
    const linePrefix = `\n${key},`
    expect(
      csv.includes(linePrefix),
      `translations.csv is missing key "${key}" — did AuthModal ` +
      `reference a key that was never added to the CSV, or was the key ` +
      `renamed on one side but not the other?`,
    ).toBe(true)
  })

  it('every AuthModal recovery-UI key has non-empty Hebrew and English values', () => {
    for (const key of REQUIRED_KEYS) {
      const startIdx = csv.indexOf(`\n${key},`)
      if (startIdx === -1) continue // presence covered above
      const eolIdx = csv.indexOf('\n', startIdx + 1)
      const line = csv.slice(startIdx + 1, eolIdx === -1 ? undefined : eolIdx)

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
 * Minimal CSV row splitter. Same shape as the copy in
 * `landing-i18n-keys.test.ts`; sufficient for this project's CSV.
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
