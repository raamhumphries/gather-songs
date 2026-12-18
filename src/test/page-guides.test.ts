/**
 * src/test/page-guides.test.ts  (v0.11.90 — status-board U-6)
 *
 * Pins for `src/lib/pageGuides.ts`: which URL gets which first-visit
 * guide, and the remembered per-browser state (seen / turned off),
 * including storage that is missing, corrupt or throws.
 */

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  GUIDE_POINTS,
  guideKeyForPath,
  parseGuideState,
  shouldAutoOpen,
  markSeen,
  turnOff,
  loadGuideState,
  saveGuideState,
  GUIDE_STORAGE_KEY,
  EMPTY_GUIDE_STATE,
  type GuideKey,
} from '@/lib/pageGuides'

describe('guideKeyForPath', () => {
  it.each([
    ['/', 'home'],
    ['/songs', 'songs'],
    ['/songs/new', 'songs_new'],
    ['/songs/abc-123', 'song'],
    ['/pro/noa', 'profile'],
    ['/pro/noa/edit', 'profile_edit'],
    ['/map', 'map'],
    ['/net', 'net'],
    ['/deals', 'deals'],
    ['/write', 'write'],
    ['/dash', 'dash'],
    ['/mine', 'mine'],
    ['/favs', 'favs'],
    ['/sugg', 'sugg'],
    ['/following', 'following'],
    ['/inbox', 'inbox'],
    ['/search', 'search'],
    ['/about', 'about'],
    ['/contact', 'contact'],
  ])('%s → %s', (p, key) => {
    expect(guideKeyForPath(p)).toBe(key)
  })

  it('ignores the /en prefix, trailing slash, query and hash', () => {
    expect(guideKeyForPath('/en')).toBe('home')
    expect(guideKeyForPath('/en/')).toBe('home')
    expect(guideKeyForPath('/en/songs/')).toBe('songs')
    expect(guideKeyForPath('/en/pro/noa/edit')).toBe('profile_edit')
    expect(guideKeyForPath('/search?q=abc')).toBe('search')
    expect(guideKeyForPath('/pro/noa#reviews')).toBe('profile')
  })

  it('returns null for pages without a guide', () => {
    for (const p of ['/tos', '/auth/callback', '/songs/abc/edit', '/english', '/unknown', '', null, undefined]) {
      expect(guideKeyForPath(p as string)).toBeNull()
    }
  })
})

describe('guide state', () => {
  it('parses missing / corrupt / foreign values as a fresh state', () => {
    expect(parseGuideState(null)).toEqual(EMPTY_GUIDE_STATE)
    expect(parseGuideState('not json')).toEqual(EMPTY_GUIDE_STATE)
    expect(parseGuideState('{"seen":"x","off":"yes"}')).toEqual(EMPTY_GUIDE_STATE)
  })

  it('keeps only known keys, once each', () => {
    expect(parseGuideState('{"seen":["map","nope","map","songs"],"off":true}'))
      .toEqual({ seen: ['map', 'songs'], off: true })
  })

  it('auto-opens only for an unseen guide while guides are on', () => {
    expect(shouldAutoOpen(EMPTY_GUIDE_STATE, 'map')).toBe(true)
    expect(shouldAutoOpen(markSeen(EMPTY_GUIDE_STATE, 'map'), 'map')).toBe(false)
    expect(shouldAutoOpen(markSeen(EMPTY_GUIDE_STATE, 'map'), 'net')).toBe(true)
    expect(shouldAutoOpen(turnOff(EMPTY_GUIDE_STATE), 'map')).toBe(false)
    expect(shouldAutoOpen(EMPTY_GUIDE_STATE, null)).toBe(false)
  })

  it('markSeen is idempotent', () => {
    const once = markSeen(EMPTY_GUIDE_STATE, 'map')
    expect(markSeen(once, 'map')).toBe(once)
  })

  it('round-trips through storage', () => {
    const store = new Map<string, string>()
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v) } }
    saveGuideState(storage, { seen: ['map'], off: false })
    expect(store.has(GUIDE_STORAGE_KEY)).toBe(true)
    expect(loadGuideState(storage)).toEqual({ seen: ['map'], off: false })
  })

  it('never throws when storage is missing or throws', () => {
    const broken = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } }
    expect(loadGuideState(broken)).toEqual(EMPTY_GUIDE_STATE)
    expect(() => saveGuideState(broken, EMPTY_GUIDE_STATE)).not.toThrow()
    expect(loadGuideState(null)).toEqual(EMPTY_GUIDE_STATE)
  })
})

describe('guide copy in translations.csv', () => {
  const csv = readFileSync(path.resolve(__dirname, '..', 'i18n', 'translations.csv'), 'utf-8')
  const row = (key: string) => {
    const start = csv.indexOf(`\n${key},`)
    if (start === -1) return null
    return csv.slice(start + 1, csv.indexOf('\n', start + 1))
  }

  it.each(Object.entries(GUIDE_POINTS) as [GuideKey, number][])(
    '%s has a title, a "what" line and exactly its points, in he + en',
    (key, points) => {
      const keys = [`guide.${key}.title`, `guide.${key}.what`]
      for (let i = 1; i <= points; i++) keys.push(`guide.${key}.do${i}`)
      for (const k of keys) {
        const line = row(k)
        expect(line, `missing ${k}`).not.toBeNull()
        // key + he + en, none empty (values may be quoted when they hold commas)
        const values = line!.slice(k.length + 1)
        expect(values.replace(/"/g, '').split(',').filter(v => v.trim()).length, `${k} needs he + en`).toBeGreaterThanOrEqual(2)
      }
      expect(row(`guide.${key}.do${points + 1}`), `${key} has more points than GUIDE_POINTS says`).toBeNull()
    },
  )

  it('has the shared button / label copy', () => {
    for (const k of ['guide.got_it', 'guide.turn_off', 'guide.open_aria', 'guide.do_heading', 'guide.close']) {
      expect(row(k), `missing ${k}`).not.toBeNull()
    }
  })
})
