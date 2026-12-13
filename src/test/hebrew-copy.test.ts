/**
 * src/test/hebrew-copy.test.ts  (v0.11.94 — Hebrew copy review)
 *
 * The operator found non-words and odd phrasing in the Hebrew UI
 * ("מגיבורים" …). A review fixed 63 strings and six role names. This
 * pins the fixes:
 *   - the known bad forms never come back (translations + constants);
 *   - old role spellings still stored as data map to the new ones
 *     (canonicalTag / tagVariants) and m022's rename list matches the
 *     app's alias list exactly.
 */

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  LEGACY_TAG_ALIASES,
  canonicalTag,
  canonicalTags,
  tagVariants,
  localizeRole,
  EXPERTISE_TAGS,
  LOOKING_FOR_TAGS,
  CHECKLIST_ROLE_SUGGESTIONS,
} from '@/lib/constants'

const root = path.resolve(__dirname, '../..')
const csv = readFileSync(path.join(root, 'src/i18n/translations.csv'), 'utf-8')
const constants = readFileSync(path.join(root, 'src/lib/constants.ts'), 'utf-8')

describe('known bad Hebrew forms stay gone', () => {
  // Non-words / broken forms found in the v0.11.94 review.
  const bad = ['מגיבורים', 'לעלוב', 'לחצ/י', 'כתב/י', 'נסיון', 'דקור', 'מוחלש', 'הכפלות', 'ערכאי', 'תופף/ת', 'שותפ/ה', 'מנגן/ית', 'בוקר/ת']

  it.each(bad)('translations.csv has no "%s"', (word) => {
    expect(new RegExp(`(^|[^\u0590-\u05FF])${word}`).test(csv)).toBe(false)
  })

  it.each(bad.filter((w) => !['לחצ/י', 'כתב/י'].includes(w)))('constants.ts strings have no "%s" (outside the legacy alias list)', (word) => {
    // v0.11.143 — `\r?\n`, not `\n`: with core.autocrlf=true (a Windows
    // checkout) the file arrives CRLF, `\n}\n` never matched, the alias
    // block was NOT stripped, and the old spellings it legitimately holds
    // failed all five assertions. The test passed in CI and failed on the
    // operator's machine, which is the worst way for a test to be wrong.
    const withoutAliases = constants.replace(/export const LEGACY_TAG_ALIASES[\s\S]*?\r?\n}\r?\n/, '')
    const code = withoutAliases.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n')
    // Not as part of a longer word (מתופף/ת contains תופף/ת).
    expect(new RegExp(`(^|[^\u0590-\u05FF])${word}`).test(code)).toBe(false)
  })
})

describe('legacy role spellings', () => {
  it('map to the current names', () => {
    expect(canonicalTag('ערכאי/ת')).toBe('מעבד/ת')
    expect(canonicalTag('תופף/ת')).toBe('מתופף/ת')
    expect(canonicalTag('זמר/זמרת')).toBe('זמר/זמרת')
  })

  it('every alias target is a real option somewhere in the app', () => {
    const options = new Set<string>([...EXPERTISE_TAGS, ...LOOKING_FOR_TAGS, ...CHECKLIST_ROLE_SUGGESTIONS])
    for (const target of Object.values(LEGACY_TAG_ALIASES)) expect(options.has(target)).toBe(true)
  })

  it('no option list still offers an old spelling', () => {
    const options = [...EXPERTISE_TAGS, ...LOOKING_FOR_TAGS, ...CHECKLIST_ROLE_SUGGESTIONS]
    for (const old of Object.keys(LEGACY_TAG_ALIASES)) expect(options).not.toContain(old)
  })

  it('canonicalTags de-duplicates old + new of the same role', () => {
    expect(canonicalTags(['תופף/ת', 'מתופף/ת', 'DJ'])).toEqual(['מתופף/ת', 'DJ'])
  })

  it('tagVariants lists every stored spelling for a filter', () => {
    expect(tagVariants('מעבד/ת')).toEqual(['מעבד/ת', 'ערכאי/ת'])
    expect(tagVariants('ערכאי/ת')).toEqual(['מעבד/ת', 'ערכאי/ת'])
    expect(tagVariants('DJ')).toEqual(['DJ'])
  })

  it('an old spelling still translates to English', () => {
    expect(localizeRole('תופף/ת', 'en')).toBe(localizeRole('מתופף/ת', 'en'))
    expect(localizeRole('תופף/ת', 'he')).toBe('מתופף/ת')
  })

  it("m022's rename list is exactly the app's alias list", () => {
    const sql = readFileSync(path.join(root, 'db/m022_rename_legacy_role_tags.sql'), 'utf-8')
    const values = sql.slice(sql.indexOf('pairs TEXT[][] := ARRAY['), sql.indexOf('];', sql.indexOf('pairs TEXT[][] := ARRAY[')))
    const pairs = [...values.matchAll(/\['([^']+)',\s*'([^']+)'\]/g)].map((m) => [m[1], m[2]])
    expect(Object.fromEntries(pairs)).toEqual(LEGACY_TAG_ALIASES)
  })
})
