/**
 * src/test/song-page.test.ts  (v0.11.92 — song page redesign)
 *
 * Pure helpers behind the new song page: which ways to listen a song has
 * and which one `?v=` picks (the player then renders only that one), the
 * team built from production-checklist people, and the "keep listening"
 * de-duplication.
 */

import { describe, it, expect } from 'vitest'
import { songSources, pickSource, playerPropsFor, teamFromChecklist, uniqueSongs, type SongSourceInput } from '@/lib/songPage'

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
