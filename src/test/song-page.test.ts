/**
 * src/test/song-page.test.ts  (v0.11.92 — song page redesign)
 *
 * Pure helpers behind the new song page: which ways to listen a song has
 * and which one `?v=` picks (the player then renders only that one), the
 * team built from production-checklist people, and the "keep listening"
 * de-duplication.
 */

import { describe, it, expect } from 'vitest'
import {
  songSources, pickSource, playerPropsFor, teamFromChecklist, uniqueSongs,
  buildListenItems, resolveListenSelection, listenHref, teamFromCredits, journeyOrder,
  type SongSourceInput, type VersionRow,
} from '@/lib/songPage'

const none: SongSourceInput = { audioUrl: null, suno_url: null, suno_embed_url: null, youtube_url: null, spotify_url: null }
const all: SongSourceInput = {
  audioUrl: 'https://signed/file.mp3',
  suno_url: 'https://suno.com/song/x',
  suno_embed_url: null,
  youtube_url: 'https://youtu.be/abc',
  spotify_url: 'https://open.spotify.com/track/1',
}

describe('songSources', () => {
  it('lists every source in preference order: file, suno, youtube, spotify', () => {
    expect(songSources(all).map((s) => s.kind)).toEqual(['file', 'suno', 'youtube', 'spotify'])
  })

  it('skips empty and whitespace-only values', () => {
    expect(songSources({ ...none, youtube_url: '   ', spotify_url: 'https://open.spotify.com/x' }).map((s) => s.kind)).toEqual(['spotify'])
  })

  it('counts Suno when only the embed URL is set', () => {
    expect(songSources({ ...none, suno_embed_url: 'https://suno.com/embed/x' }).map((s) => s.kind)).toEqual(['suno'])
  })

  it('is empty for a song with nothing to play', () => {
    expect(songSources(none)).toEqual([])
  })
})

describe('pickSource', () => {
  const sources = songSources(all)

  it('uses ?v= when the song has that source', () => {
    expect(pickSource(sources, 'youtube')).toBe('youtube')
  })

  it('falls back to the first source for a missing or unknown value', () => {
    expect(pickSource(sources, null)).toBe('file')
    expect(pickSource(sources, 'tiktok')).toBe('file')
    expect(pickSource(songSources({ ...none, spotify_url: 'x' }), 'youtube')).toBe('spotify')
  })

  it('is null when there is nothing to play', () => {
    expect(pickSource([], 'file')).toBeNull()
  })
})

describe('playerPropsFor', () => {
  it('keeps only the chosen source — YouTube no longer hides the uploaded file', () => {
    expect(playerPropsFor('file', all)).toEqual({ audioUrl: all.audioUrl, sunoUrl: null, sunoEmbedUrl: null, youtubeUrl: null, spotifyUrl: null })
    expect(playerPropsFor('youtube', all)).toEqual({ audioUrl: null, sunoUrl: null, sunoEmbedUrl: null, youtubeUrl: all.youtube_url, spotifyUrl: null })
  })

  it('passes both Suno URLs for the Suno source', () => {
    const input = { ...none, suno_url: 'page', suno_embed_url: 'embed' }
    expect(playerPropsFor('suno', input)).toMatchObject({ sunoUrl: 'page', sunoEmbedUrl: 'embed' })
  })

  it('passes nothing when no source is chosen', () => {
    expect(Object.values(playerPropsFor(null, all)).every((v) => v === null)).toBe(true)
  })
})

describe('teamFromChecklist', () => {
  const noa = { id: 'u1', username: 'noa', display_name: 'נועה', avatar_url: 'https://a/noa.png' }

  it('merges rows per person and keeps roles in first-seen order, no duplicates', () => {
    const team = teamFromChecklist([
      { role: 'שירה', assignee_name: null, assignee: noa },
      { role: 'מיקס', assignee_name: 'דן', assignee: null },
      { role: 'עיבוד', assignee_name: null, assignee: noa },
      { role: 'שירה', assignee_name: null, assignee: noa },
    ])
    expect(team).toEqual([
      { key: 'p:u1', name: 'נועה', username: 'noa', avatarUrl: 'https://a/noa.png', roles: ['שירה', 'עיבוד'] },
      { key: 'n:דן', name: 'דן', username: null, avatarUrl: null, roles: ['מיקס'] },
    ])
  })

  it('skips rows without anyone and tolerates missing roles', () => {
    expect(teamFromChecklist([
      { role: 'מאסטרינג', assignee_name: '  ', assignee: null },
      { role: null, assignee_name: 'Dana', assignee: null },
      { role: '', assignee_name: 'dana', assignee: null },
    ])).toEqual([{ key: 'n:dana', name: 'Dana', username: null, avatarUrl: null, roles: [] }])
  })

  it('falls back to the username when a profile has no display name', () => {
    expect(teamFromChecklist([{ role: null, assignee_name: null, assignee: { ...noa, display_name: null } }])[0].name).toBe('noa')
  })
})

describe('uniqueSongs', () => {
  const s = (id: string) => ({ id, title: id, coverUrl: null, byline: null })

  it('drops the current song and duplicates across lists, up to the limit', () => {
    expect(uniqueSongs([[s('a'), s('me'), s('b')], [s('b'), s('c'), s('d')]], 'me', 3).map((x) => x.id)).toEqual(['a', 'b', 'c'])
  })

  it('returns fewer when there are not enough', () => {
    expect(uniqueSongs([[s('me')], []], 'me', 4)).toEqual([])
  })
})

// ─── v0.11.93 — versions (m021) ────────────────────────────


describe('versions: buildListenItems', () => {
  const version = (id: string, extra: Partial<VersionRow> = {}): VersionRow => ({
    id, title: `t-${id}`, kind: 'demo', recorded_on: null, about: null, file_id: null,
    youtube_url: null, spotify_url: null, suno_url: null, suno_embed_url: null, ...extra,
  })
  const team = [{ key: 'n:x', name: 'x', username: null, avatarUrl: null, roles: [] }]

  it('without versions: just the original, even when it has nothing to play', () => {
    const items = buildListenItems({ input: none, about: 'על', team }, [], [])
    expect(items.map((i) => i.id)).toEqual(['original'])
    expect(items[0]).toMatchObject({ kind: 'original', title: null, about: 'על', team })
  })

  it('the original comes first when it can be heard, then versions in order', () => {
    const items = buildListenItems({ input: { ...none, youtube_url: 'y' }, about: null, team }, [version('a'), version('b')], [])
    expect(items.map((i) => i.id)).toEqual(['original', 'a', 'b'])
  })

  it('a silent original is dropped once there are versions', () => {
    const items = buildListenItems({ input: none, about: null, team }, [version('a', { file_id: 'f1' })], [])
    expect(items.map((i) => i.id)).toEqual(['a'])
    expect(items[0].sources.map((s) => s.kind)).toEqual(['file'])
    expect(items[0].fileId).toBe('f1')
  })

  it('each version gets its own credits as its team', () => {
    const items = buildListenItems({ input: none, about: null, team }, [version('a'), version('b')], [
      { version_id: 'a', name: 'דנה', role: 'שירה', profile: null },
      { version_id: 'b', name: null, role: 'מיקס', profile: { id: 'u1', username: 'ron', display_name: null, avatar_url: null } },
    ])
    expect(items[0].team.map((m) => m.name)).toEqual(['דנה'])
    expect(items[1].team).toEqual([{ key: 'p:u1', name: 'ron', username: 'ron', avatarUrl: null, roles: ['מיקס'] }])
  })

  it('teamFromCredits skips empty credits', () => {
    expect(teamFromCredits([{ version_id: 'a', name: ' ', role: 'x', profile: null }])).toEqual([])
  })
})

describe('versions: resolveListenSelection', () => {
  const items = buildListenItems(
    { input: { ...none, youtube_url: 'y', audioUrl: 'file:p' }, about: null, team: [] },
    [{ id: 'a', title: 'A', kind: 'acoustic', recorded_on: null, about: null, file_id: null, youtube_url: null, spotify_url: 'sp', suno_url: null, suno_embed_url: null }],
    [],
  )

  it('picks the item by id and its source by ?s=', () => {
    expect(resolveListenSelection(items, 'original', 'youtube')).toMatchObject({ item: { id: 'original' }, source: 'youtube' })
    expect(resolveListenSelection(items, 'a', null)).toMatchObject({ item: { id: 'a' }, source: 'spotify' })
  })

  it('keeps v0.11.92 links working: ?v=<source> means the original + that source', () => {
    expect(resolveListenSelection(items, 'youtube', null)).toMatchObject({ item: { id: 'original' }, source: 'youtube' })
  })

  it('falls back to the first item and its first source', () => {
    expect(resolveListenSelection(items, 'gone', 'x')).toMatchObject({ item: { id: 'original' }, source: 'file' })
    expect(resolveListenSelection([], 'a', null)).toEqual({ item: null, source: null })
  })

  it('listenHref adds ?s= only when given', () => {
    expect(listenHref('s1', 'a')).toBe('/songs/s1?v=a')
    expect(listenHref('s1', 'original', 'youtube')).toBe('/songs/s1?v=original&s=youtube')
  })
})

describe('journeyOrder (S-3)', () => {
  const base = buildListenItems({ input: { ...none, youtube_url: 'y' }, about: null, team: [] }, [
    { id: 'undated', title: 'U', kind: 'other', recorded_on: null, about: null, file_id: null, youtube_url: 'y', spotify_url: null, suno_url: null, suno_embed_url: null },
    { id: 'late', title: 'L', kind: 'live', recorded_on: '2026-09-01', about: null, file_id: null, youtube_url: 'y', spotify_url: null, suno_url: null, suno_embed_url: null },
    { id: 'early', title: 'E', kind: 'demo', recorded_on: '2026-01-10', about: null, file_id: null, youtube_url: 'y', spotify_url: null, suno_url: null, suno_embed_url: null },
  ], [])

  it('oldest first; the original at its upload date; undated last', () => {
    expect(journeyOrder(base, '2026-05-05T08:00:00Z').map((x) => [x.item.id, x.date])).toEqual([
      ['early', '2026-01-10'], ['original', '2026-05-05'], ['late', '2026-09-01'], ['undated', null],
    ])
  })

  it('listenHref keeps the journey view', () => {
    expect(listenHref('s1', 'early', null, 'journey')).toBe('/songs/s1?v=early&view=journey')
  })
})
