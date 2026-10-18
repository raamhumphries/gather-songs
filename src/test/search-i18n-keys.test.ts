/**
 * src/test/search-i18n-keys.test.ts  (v0.11.87)
 *
 * i18n contract for site-wide search: every key referenced by
 * `<NavSearch>`, `<SearchResultList>` callers and `/search` exists in
 * `translations.csv` with non-empty Hebrew AND English values, and the
 * placeholder tokens the code `.replace()`s are present in both
 * languages. Same pattern as `auth-modal-i18n-keys.test.ts`.
 */

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const CSV_PATH = path.resolve(__dirname, '..', 'i18n', 'translations.csv')

const REQUIRED_KEYS: readonly string[] = [
  'nav.search_open',
  'meta.search.title',
  'meta.search.description',
  'search.dialog_label',
  'search.input_label',
  'search.placeholder',
  'search.submit',
  'search.close',
  'search.section_songs',
  'search.section_creators',
  'search.by_creator',
  'search.min_length',
  'search.loading',
  'search.results_count',
  'search.no_results',
  'search.error',
  'search.see_all',
  'search.page_title',
  'search.page_prompt',
  'search.page_results_for',
]

/** Keys whose value the code fills in with `.replace(token, …)`. */
const TOKENS: Record<string, string> = {
  'search.by_creator': '{name}',
  'search.results_count': '{count}',
  'search.no_results': '{term}',
  'search.page_results_for': '{term}',
}

function rowFor(csv: string, key: string): string[] | null {
  const start = csv.indexOf(`\n${key},`)
  if (start === -1) return null
  const eol = csv.indexOf('\n', start + 1)
  return parseSimpleCsvRow(csv.slice(start + 1, eol === -1 ? undefined : eol))
}

describe('search i18n keys (v0.11.87)', () => {
  const csv = readFileSync(CSV_PATH, 'utf-8')

  it.each(REQUIRED_KEYS)('%s exists with Hebrew and English values', (key) => {
    const fields = rowFor(csv, key)
    expect(fields, `translations.csv is missing key "${key}"`).not.toBeNull()
    expect(fields!).toHaveLength(3)
    expect(fields![1].trim().length, `Hebrew value for "${key}" is empty`).toBeGreaterThan(0)
    expect(fields![2].trim().length, `English value for "${key}" is empty`).toBeGreaterThan(0)
  })

  it.each(Object.entries(TOKENS))('%s keeps the %s token in both languages', (key, token) => {
    const fields = rowFor(csv, key)!
    expect(fields[1]).toContain(token)
    expect(fields[2]).toContain(token)
  })

  it('declares each key exactly once', () => {
    for (const key of REQUIRED_KEYS) {
      expect(csv.split(`\n${key},`).length - 1, `"${key}" is duplicated`).toBe(1)
    }
  })
})

/** Minimal CSV row splitter — same as the other i18n contract tests. */
function parseSimpleCsvRow(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let inQuotes = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++ }
      else if (ch === '"') inQuotes = false
      else cur += ch
    } else if (ch === '"') inQuotes = true
    else if (ch === ',') { out.push(cur); cur = '' }
    else cur += ch
  }
  out.push(cur)
  return out
}
