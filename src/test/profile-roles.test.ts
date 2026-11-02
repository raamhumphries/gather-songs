/**
 * src/test/profile-roles.test.ts  (v0.11.123 — role-based profiles, stage 1)
 *
 * The family a profile belongs to (artists vs service providers) decides
 * the order of its sections and the wording of its contact button.
 */

import { describe, it, expect } from 'vitest'
import { EXPERTISE_TAGS } from '@/lib/constants'
import { ROLE_KIND, ctaKey, familyOf, profileLayout, roleKind } from '@/lib/profileRoles'
import { TRANSLATIONS_CSV } from '@/i18n/translations.generated'
import { parseCsv } from '@/i18n/parseCsv'

const ROWS = new Map(parseCsv(TRANSLATIONS_CSV).map((r) => [r[0], r]))

describe('profileRoles', () => {
  it('every expertise tag has a role kind (a new tag must pick one)', () => {
    for (const tag of EXPERTISE_TAGS) expect(roleKind(tag), tag).not.toBeNull()
    expect(Object.keys(ROLE_KIND).sort()).toEqual([...EXPERTISE_TAGS].sort())
  })

  it('every role kind has a button text in both languages', () => {
    const kinds = new Set(Object.values(ROLE_KIND))
    for (const kind of kinds) {
      const key = ctaKey(kind)
      expect(ROWS.get(key)?.[1], key).toBeTruthy()
      expect(ROWS.get(key)?.[2], key).toBeTruthy()
    }
  })

  it('a singer is an artist: songs first, "book me to sing"', () => {
    const l = profileLayout(['זמר/זמרת'])
    expect(l).toMatchObject({ family: 'artist', kind: 'singer', mixed: false })
    expect(l.sections).toEqual(['songs', 'services', 'credits', 'reviews'])
    expect(ctaKey(l.kind)).toBe('role.cta.singer')
  })

  it('a producer is a service provider: work first, then reviews, own songs last', () => {
    const l = profileLayout(['מיקסר/ת', 'מפיק/ה מוזיקלי/ת'])
    expect(l).toMatchObject({ family: 'service', kind: 'producer' })
    expect(l.sections).toEqual(['services', 'credits', 'reviews', 'songs'])
    // Main family's roles in EXPERTISE_TAGS order.
    expect(l.roles).toEqual(['מפיק/ה מוזיקלי/ת', 'מיקסר/ת'])
  })

  it('more tags in one family wins; a tie stays an artist', () => {
    expect(profileLayout(['זמר/זמרת', 'מיקסר/ת', 'מאסטרינג']).family).toBe('service')
    const tie = profileLayout(['ווקאל קואצ\'', 'זמר/זמרת'])
    expect(tie).toMatchObject({ family: 'artist', kind: 'singer', mixed: true })
    // The other family's roles follow the main ones.
    expect(tie.roles).toEqual(['זמר/זמרת', 'ווקאל קואצ\''])
  })

  it('old spellings count; unknown tags and no tags → the generic button', () => {
    expect(profileLayout(['בוקר/ת הופעות'])).toMatchObject({ family: 'service', kind: 'business' })
    const none = profileLayout(['מפיק', 'something'])
    expect(none).toMatchObject({ family: 'artist', kind: null, roles: [], mixed: false })
    expect(ctaKey(none.kind)).toBe('profile.send_message')
  })

  it('families: players and DJs are artists; coaches and visual people are services', () => {
    expect(familyOf('player')).toBe('artist')
    expect(familyOf('dj')).toBe('artist')
    expect(familyOf('coach')).toBe('service')
    expect(familyOf('visual')).toBe('service')
  })
})
