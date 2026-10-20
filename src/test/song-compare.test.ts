/**
 * src/test/song-compare.test.ts  (v0.11.99 — song page S-4, design ב׳)
 *
 * Pure helpers behind "compare two versions":
 *   - only items with an uploaded file that exists can be compared
 *     (YouTube / Spotify / Suno can't be timed by the A/B switch);
 *   - the pair: defaults, never the same item twice, null below two;
 *   - the switch keeps the same second, inside the other file.
 */

import { describe, it, expect } from 'vitest'
import { buildListenItems, type SongSourceInput, type VersionRow } from '@/lib/songPage'
import { comparableItems, compareHref, itemFileId, resolveComparePair, switchTime } from '@/lib/songCompare'

const none: SongSourceInput = { audioUrl: null, suno_url: null, suno_embed_url: null, youtube_url: null, spotify_url: null }
const version = (id: string, extra: Partial<VersionRow> = {}): VersionRow => ({
  id, title: `t-${id}`, kind: 'demo', recorded_on: null, about: null, file_id: null,
  youtube_url: null, spotify_url: null, suno_url: null, suno_embed_url: null, ...extra,
})

describe('comparableItems', () => {
  const items = buildListenItems(
    { input: { ...none, audioUrl: 'file:main', youtube_url: 'y' }, about: null, team: [] },
    [
      version('acoustic', { file_id: 'f-ac' }),
      version('yt', { youtube_url: 'y2' }),
      version('suno', { suno_embed_url: 'https://suno.com/embed/x' }),
      version('gone', { file_id: 'f-deleted' }),
    ],
    [],
  )

  it('keeps the original and versions with an uploaded file that exists', () => {
    const ids = comparableItems(items, 'main', new Set(['main', 'f-ac'])).map((i) => i.id)
    expect(ids).toEqual(['original', 'acoustic'])
  })

  it('the original counts only through the song main file', () => {
    expect(itemFileId(items[0], 'main')).toBe('main')
    expect(itemFileId(items[1], 'main')).toBe('f-ac')
    const ids = comparableItems(items, null, new Set(['f-ac'])).map((i) => i.id)
    expect(ids).toEqual(['acoustic'])
  })
})

describe('resolveComparePair', () => {
  const items = buildListenItems(
    { input: { ...none, audioUrl: 'file:main' }, about: null, team: [] },
    [version('a', { file_id: 'fa' }), version('b', { file_id: 'fb' })],
    [],
  )

  it('defaults to the first two items', () => {
    const pair = resolveComparePair(items, null, null)
    expect([pair?.a.id, pair?.b.id]).toEqual(['original', 'a'])
  })

  it('honours ?a= and ?b=', () => {
    const pair = resolveComparePair(items, 'b', 'original')
    expect([pair?.a.id, pair?.b.id]).toEqual(['b', 'original'])
  })

  it('never compares an item with itself', () => {
    const pair = resolveComparePair(items, 'a', 'a')
    expect([pair?.a.id, pair?.b.id]).toEqual(['a', 'original'])
  })

  it('unknown ids fall back to the defaults', () => {
    const pair = resolveComparePair(items, 'nope', 'zzz')
    expect([pair?.a.id, pair?.b.id]).toEqual(['original', 'a'])
  })

  it('null with fewer than two items', () => {
    expect(resolveComparePair(items.slice(0, 1), null, null)).toBeNull()
    expect(resolveComparePair([], null, null)).toBeNull()
  })
})

describe('compareHref / switchTime', () => {
  it('builds the compare link', () => {
    expect(compareHref('s1', 'original', 'v 2')).toBe('/songs/s1/compare?a=original&b=v+2')
  })

  it('carries on from the same second', () => {
    expect(switchTime(72.4, 185)).toBe(72.4)
  })

  it('stays inside a shorter take', () => {
    expect(switchTime(200, 150)).toBe(149.75)
  })

  it('unknown duration (not loaded yet) keeps the second; bad input is 0', () => {
    expect(switchTime(30, NaN)).toBe(30)
    expect(switchTime(NaN, 100)).toBe(0)
    expect(switchTime(-3, 100)).toBe(0)
  })
})
