/**
 * src/test/media-links.test.ts  (v0.11.95)
 *
 * `src/lib/mediaLinks.ts` — which pasted links will play (and what we
 * store), which won't (and why) — plus the player-side parsers in
 * `src/lib/utils.ts` that now accept the same shapes, so links already
 * in the database play too.
 */

import { describe, it, expect } from 'vitest'
import {
  checkYouTubeLink,
  checkSpotifyLink,
  checkSunoLinks,
  checkMediaLinks,
  mediaLinkProblemKey,
  parseLink,
} from '@/lib/mediaLinks'
import {
  getYouTubeEmbedUrl,
  getYouTubeVideoId,
  getSpotifyEmbedUrl,
  getSpotifyEmbedUri,
  getSunoSongId,
} from '@/lib/utils'

const ID = 'dQw4w9WgXcQ'
const UUID = '0b7a1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d'

describe('checkYouTubeLink', () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?feature=share&v=${ID}&t=10`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}&list=RDAMVM`,
    `https://youtu.be/${ID}?si=abc`,
    `youtu.be/${ID}`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/live/${ID}?si=x`,
    `https://www.youtube.com/embed/${ID}`,
    `  https://www.youtube-nocookie.com/embed/${ID}  `,
  ])('plays: %s', (input) => {
    expect(checkYouTubeLink(input)).toEqual({ ok: true, url: `https://www.youtube.com/watch?v=${ID}` })
  })

  it('empty is fine (nothing stored)', () => {
    expect(checkYouTubeLink('   ')).toEqual({ ok: true, url: null })
  })

  it.each([
    ['not a link', 'not_a_link'],
    ['javascript:alert(1)', 'not_a_link'],
    ['https://vimeo.com/123', 'wrong_site'],
    ['https://www.youtube.com/playlist?list=PL123', 'youtube_playlist'],
    ['https://www.youtube.com/@artist', 'youtube_no_video'],
    ['https://www.youtube.com/watch?v=short', 'youtube_no_video'],
  ])('rejects %s → %s', (input, problem) => {
    expect(checkYouTubeLink(input)).toEqual({ ok: false, problem })
  })
})

describe('checkSpotifyLink', () => {
  it.each([
    ['https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=1', 'track/4uLU6hMCjMI75M1A2tKUQC'],
    ['https://open.spotify.com/intl-he/track/4uLU6hMCjMI75M1A2tKUQC', 'track/4uLU6hMCjMI75M1A2tKUQC'],
    ['open.spotify.com/album/1DFixLWuPkv3KT3TnV35m3', 'album/1DFixLWuPkv3KT3TnV35m3'],
    ['https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M', 'playlist/37i9dQZF1DXcBWIGoYBM5M'],
  ])('plays: %s', (input, path) => {
    expect(checkSpotifyLink(input)).toEqual({ ok: true, url: `https://open.spotify.com/${path}` })
  })

  it.each([
    ['https://spotify.link/AbCdEf', 'spotify_short'],
    ['https://spoti.fi/3xyz', 'spotify_short'],
    ['https://open.spotify.com/artist/0OdUWJ0sBjDrqHygGUXeCF', 'spotify_not_playable'],
    ['https://open.spotify.com/episode/abc123', 'spotify_not_playable'],
    ['https://music.apple.com/il/album/1', 'wrong_site'],
  ])('rejects %s → %s', (input, problem) => {
    expect(checkSpotifyLink(input)).toEqual({ ok: false, problem })
  })
})

describe('checkSunoLinks', () => {
  it('page link with an id → the player gets a derived embed', () => {
    expect(checkSunoLinks(`https://suno.com/song/${UUID}`, '')).toEqual({
      page: { ok: true, url: `https://suno.com/song/${UUID}` },
      embed: { ok: true, url: `https://suno.com/embed/${UUID}` },
    })
  })

  it('page link with a slug before the id still plays', () => {
    expect(checkSunoLinks(`https://suno.com/song/my-song-${UUID}`, '').embed).toEqual({
      ok: true,
      url: `https://suno.com/embed/${UUID}`,
    })
  })

  it('a short share link alone does not play — told what to do', () => {
    expect(checkSunoLinks('https://suno.com/s/AbC123', '')).toEqual({
      page: { ok: false, problem: 'suno_short' },
      embed: { ok: true, url: null },
    })
  })

  it('a short page link is fine as a link when the embed gives the id', () => {
    const r = checkSunoLinks('https://suno.com/s/AbC123', `<iframe src="https://suno.com/embed/${UUID}" width="760"></iframe>`)
    expect(r.page).toEqual({ ok: true, url: 'https://suno.com/s/AbC123' })
    expect(r.embed).toEqual({ ok: true, url: `https://suno.com/embed/${UUID}` })
  })

  it('a page URL pasted into the embed field is turned into an embed', () => {
    expect(checkSunoLinks('', `https://suno.com/song/${UUID}`).embed).toEqual({
      ok: true,
      url: `https://suno.com/embed/${UUID}`,
    })
  })

  it('the embed field rejects short links, other sites and non-links', () => {
    expect(checkSunoLinks('', 'https://suno.com/s/x').embed).toEqual({ ok: false, problem: 'suno_short' })
    expect(checkSunoLinks('', 'https://suno.com/create').embed).toEqual({ ok: false, problem: 'suno_no_song' })
    expect(checkSunoLinks('', 'https://udio.com/songs/1').embed).toEqual({ ok: false, problem: 'wrong_site' })
    expect(checkSunoLinks('', '<div>').embed).toEqual({ ok: false, problem: 'not_a_link' })
    expect(checkSunoLinks('https://youtube.com/x', '').page).toEqual({ ok: false, problem: 'wrong_site' })
  })
})

describe('checkMediaLinks', () => {
  it('reports the first problem in field order and the YouTube id', () => {
    const ok = checkMediaLinks({ youtube: `youtu.be/${ID}`, spotify: '', suno: '', sunoEmbed: '' })
    expect(ok.firstProblem).toBeNull()
    expect(ok.youTubeId).toBe(ID)
    const bad = checkMediaLinks({ youtube: '', spotify: 'https://spotify.link/x', suno: 'https://suno.com/s/y', sunoEmbed: '' })
    expect(bad.firstProblem).toBe('spotify')
    expect(bad.youTubeId).toBeNull()
  })

  it('problem keys name the site for wrong_site', () => {
    expect(mediaLinkProblemKey('sunoEmbed', 'wrong_site')).toBe('links.wrong_site_suno')
    expect(mediaLinkProblemKey('youtube', 'wrong_site')).toBe('links.wrong_site_youtube')
    expect(mediaLinkProblemKey('spotify', 'spotify_short')).toBe('links.spotify_short')
  })

  it('parseLink only takes http(s)', () => {
    expect(parseLink('ftp://x.com/a')).toBeNull()
    expect(parseLink('')).toBeNull()
    expect(parseLink('suno.com/song/1')?.href).toBe('https://suno.com/song/1')
  })
})

describe('player parsers accept the same shapes (existing rows play too)', () => {
  it('YouTube', () => {
    for (const u of [
      `https://youtube.com/watch?feature=share&v=${ID}`,
      `https://www.youtube.com/shorts/${ID}`,
      `https://www.youtube.com/live/${ID}`,
      `https://youtu.be/${ID}`,
      `https://music.youtube.com/watch?v=${ID}`,
    ]) {
      expect(getYouTubeEmbedUrl(u)).toBe(`https://www.youtube.com/embed/${ID}`)
      expect(getYouTubeVideoId(u)).toBe(ID)
    }
    expect(getYouTubeEmbedUrl('https://www.youtube.com/playlist?list=PL1')).toBeNull()
  })

  it('Spotify /intl-he/', () => {
    expect(getSpotifyEmbedUrl('https://open.spotify.com/intl-he/track/abc123')).toBe(
      'https://open.spotify.com/embed/track/abc123',
    )
    expect(getSpotifyEmbedUri('https://open.spotify.com/intl-he/track/abc123')).toEqual({
      kind: 'track',
      uri: 'spotify:track:abc123',
    })
  })

  it('Suno id prefers the UUID over a slug', () => {
    expect(getSunoSongId(`https://suno.com/song/my-title-${UUID}`)).toBe(UUID)
    expect(getSunoSongId(`https://suno.com/embed/${UUID}`)).toBe(UUID)
    expect(getSunoSongId('https://suno.com/s/AbC123')).toBe('AbC123')
  })
})
