/**
 * src/test/username.test.ts  (v0.11.143 — U-9)
 *
 * Pins for `src/lib/username.ts`: the handle's character perimeter,
 * the look-alike gate that keeps one member from wearing another
 * member's name, and the Hebrew → Latin suggestion.
 *
 * These rules are duplicated server-side in `change_my_username()`
 * (db/m034_username_choice.sql). If a case here changes, change it
 * there too — the browser copy is a courtesy, the DB copy is the rule.
 */

import { describe, it, expect } from 'vitest'
import {
  normalizeUsername,
  isPlaceholderUsername,
  usernameSkeleton,
  looksLikeSameUsername,
  checkUsername,
  suggestUsername,
  RESERVED_USERNAMES,
  USERNAME_MAX,
} from '@/lib/username'

describe('normalizeUsername', () => {
  it('strips @, trims and lower-cases', () => {
    expect(normalizeUsername('  @Noa_B ')).toBe('noa_b')
    expect(normalizeUsername('@@dana')).toBe('dana')
    expect(normalizeUsername('DANA.LEVI')).toBe('dana.levi')
  })

  it('leaves an empty string empty', () => {
    expect(normalizeUsername('   ')).toBe('')
    expect(normalizeUsername('@')).toBe('')
  })
})

describe('checkUsername', () => {
  it('accepts a plain handle', () => {
    expect(checkUsername('noa')).toBeNull()
    expect(checkUsername('dana_levi')).toBeNull()
    expect(checkUsername('dj.ron-2')).toBeNull()
    expect(checkUsername('@Noa')).toBeNull()
  })

  it('refuses an empty handle', () => {
    expect(checkUsername('')).toBe('empty')
    expect(checkUsername('  @ ')).toBe('empty')
  })

  it('refuses one too short or too long', () => {
    expect(checkUsername('a')).toBe('too_short')
    expect(checkUsername('ab')).toBeNull()
    expect(checkUsername('a'.repeat(USERNAME_MAX))).toBeNull()
    expect(checkUsername('a'.repeat(USERNAME_MAX + 1))).toBe('too_long')
  })

  it('refuses anything outside a-z 0-9 _ . -', () => {
    expect(checkUsername('דנה')).toBe('invalid_chars')
    expect(checkUsername('noa shir')).toBe('invalid_chars')
    expect(checkUsername('noa/../admin')).toBe('invalid_chars')
    expect(checkUsername('noa@levi')).toBe('invalid_chars')
    expect(checkUsername('noa!')).toBe('invalid_chars')
  })

  it('refuses a handle that claims authority or the brand', () => {
    expect(checkUsername('admin')).toBe('reserved')
    expect(checkUsername('Support')).toBe('reserved')
    expect(checkUsername('gather')).toBe('reserved')
    expect(checkUsername('anonymous')).toBe('reserved')
  })

  it('keeps the `user_` prefix for seeded placeholders', () => {
    expect(checkUsername('user_a3f91c2b')).toBe('placeholder_shape')
    expect(checkUsername('user_anything')).toBe('placeholder_shape')
    // but a handle that merely starts with "use" is fine
    expect(checkUsername('useful')).toBeNull()
  })

  it('reserves `u`, which a sibling /pro/u route would shadow', () => {
    expect(RESERVED_USERNAMES.has('u')).toBe(true)
  })
})

describe('isPlaceholderUsername', () => {
  it('recognises what handle_new_user seeds', () => {
    expect(isPlaceholderUsername('user_a3f91c2b')).toBe(true)
    expect(isPlaceholderUsername('USER_A3F91C2B')).toBe(true)
  })

  it('does not treat a chosen handle as a placeholder', () => {
    expect(isPlaceholderUsername('dana_levi')).toBe(false)
    expect(isPlaceholderUsername('user_dana')).toBe(false)
    expect(isPlaceholderUsername('user_a3f91c2b9')).toBe(false)
  })
})

describe('usernameSkeleton / looksLikeSameUsername', () => {
  it('collapses separators', () => {
    expect(usernameSkeleton('dana.levi')).toBe('danalevi')
    expect(usernameSkeleton('dana-levi')).toBe('danalevi')
    expect(usernameSkeleton('dana_levi')).toBe('danalevi')
  })

  it('maps digits that read as letters', () => {
    expect(usernameSkeleton('dana1evi')).toBe('danalevi')
    expect(usernameSkeleton('r0n')).toBe('ron')
    expect(usernameSkeleton('5hir')).toBe('shir')
  })

  it('catches the four spellings of one name', () => {
    for (const look of ['dana.levi', 'dana-levi', 'danalevi', 'dana1evi']) {
      expect(looksLikeSameUsername('dana_levi', look)).toBe(true)
    }
  })

  it('does not collapse genuinely different names', () => {
    expect(looksLikeSameUsername('dana', 'danna')).toBe(false)
    expect(looksLikeSameUsername('ron', 'rona')).toBe(false)
    // conservative on purpose — letter pairs are left alone
    expect(looksLikeSameUsername('bjorn', 'bjom')).toBe(false)
  })

  it('never matches on an empty skeleton', () => {
    expect(looksLikeSameUsername('___', '...')).toBe(false)
  })
})

describe('suggestUsername', () => {
  it('transliterates a Hebrew display name', () => {
    expect(suggestUsername('דנה לוי')).toBe('dnh_lvy')
    expect(suggestUsername('נועה')).toBe('nvah')
  })

  it('cleans a Latin display name', () => {
    expect(suggestUsername('Noa B.')).toBe('noa_b')
    expect(suggestUsername('DJ   Ron')).toBe('dj_ron')
  })

  it('returns null when nothing usable comes out', () => {
    expect(suggestUsername(null)).toBeNull()
    expect(suggestUsername('')).toBeNull()
    expect(suggestUsername('!!!')).toBeNull()
    expect(suggestUsername('א')).toBeNull()
  })

  it('never suggests a reserved or placeholder-shaped handle', () => {
    expect(suggestUsername('admin')).toBeNull()
    expect(suggestUsername('Support')).toBeNull()
  })

  it('never suggests something the field would then refuse', () => {
    for (const name of ['דנה לוי', 'Noa B.', 'עומר אדם', 'Yael-Cohen', 'שיר']) {
      const s = suggestUsername(name)
      if (s !== null) expect(checkUsername(s)).toBeNull()
    }
  })
})
