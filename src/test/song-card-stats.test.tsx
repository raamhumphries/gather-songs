/**
 * src/test/song-card-stats.test.tsx  (v0.11.150 — CRS-2)
 *
 * The song card shows when the song was published and how many suggestions
 * (the site's comments) it has; the count comes from an embedded count in
 * the same query, and a query that did not ask for it shows no number.
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

vi.mock('@/lib/sb/client', () => ({ createClient: () => ({}) }))
vi.mock('@/i18n/I18nProvider', () => ({
  // The count template is real, so the test sees the number in the label.
  useTranslation: () => ({ t: (k: string) => (k === 'songs.card_suggestions_many' ? '{count} הצעות ותגובות' : k), locale: 'he' }),
}))

import { SUGGESTION_COUNT_EMBED, readSuggestionCount, reportSongListError } from '@/lib/songCardStats'
import { SongCard } from '@/c/sng/SongCard'
import type { SongWithProfile } from '@/t/database'

const NOW = new Date('2026-12-18T12:00:00Z')

function song(over: Partial<SongWithProfile> = {}): SongWithProfile {
  return {
    id: 's1', owner_id: 'o', title: 'שיר', description: null, song_type: 'complete_song', readiness: 'demo', genre: null,
    duration_seconds: null, lyrics: null, lyrics_lang: null, contract_type: 'A', youtube_url: null, spotify_url: null,
    suno_url: null, suno_embed_url: null, cover_url: null, is_public: true, play_count: 0, average_rating: null, rating_count: 0,
    created_at: '2026-12-15T12:00:00Z', updated_at: '2026-12-15T12:00:00Z',
    profiles: { id: 'o', username: 'dana', display_name: 'דנה', avatar_url: null },
    song_tags: [], song_files: [],
    ...over,
  } as unknown as SongWithProfile
}

afterEach(() => { vi.useRealTimers() })

describe('readSuggestionCount', () => {
  it('reads the embedded count', () => {
    expect(readSuggestionCount({ suggestion_count: [{ count: 7 }] })).toBe(7)
    expect(readSuggestionCount({ suggestion_count: [{ count: 0 }] })).toBe(0)
  })
  it('an empty embed is zero', () => {
    expect(readSuggestionCount({ suggestion_count: [] })).toBe(0)
  })
  it('null when the query did not ask for it', () => {
    expect(readSuggestionCount({})).toBeNull()
    expect(readSuggestionCount({ suggestion_count: null })).toBeNull()
  })
  it('a malformed value is zero, never NaN or negative', () => {
    expect(readSuggestionCount({ suggestion_count: [{ count: Number.NaN }] })).toBe(0)
    expect(readSuggestionCount({ suggestion_count: [{ count: -1 }] })).toBe(0)
  })
  it('reportSongListError is silent without an error', () => {
    expect(() => reportSongListError(null, 'songs')).not.toThrow()
    expect(() => reportSongListError({ code: 'PGRST100', message: 'x' }, 'songs')).not.toThrow()
  })
  it('is an aliased embed, so it never collides with the song page’s song_suggestions list', () => {
    expect(SUGGESTION_COUNT_EMBED).toBe('suggestion_count:song_suggestions(count)')
  })
})

describe('the song card', () => {
  it('shows the publish time as a relative <time> with the exact date in its title', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(NOW)
    const { container } = render(<SongCard song={song()} />)
    const time = container.querySelector('time')
    expect(time).not.toBeNull()
    expect(time!.getAttribute('dateTime')).toBe('2026-12-15T12:00:00Z')
    expect(time!.textContent).toBe('לפני 3 ימים')
    expect(time!.getAttribute('title')).toBe('songs.uploaded_on 15.12.2026')
  })

  it('shows the suggestion count, including zero, with a spoken label', () => {
    const { rerender } = render(<SongCard song={song({ suggestion_count: [{ count: 4 }] })} />)
    const stat = screen.getByTestId('song-card-suggestions')
    expect(stat.textContent).toBe('4')
    expect(stat.getAttribute('aria-label')).toBe('4 הצעות ותגובות')

    rerender(<SongCard song={song({ suggestion_count: [{ count: 1 }] })} />)
    expect(screen.getByTestId('song-card-suggestions').getAttribute('aria-label')).toBe('songs.card_suggestions_one')

    rerender(<SongCard song={song({ suggestion_count: [{ count: 0 }] })} />)
    expect(screen.getByTestId('song-card-suggestions').textContent).toBe('0')
    expect(screen.getByTestId('song-card-suggestions').getAttribute('aria-label')).toBe('0 הצעות ותגובות')
  })

  it('shows no count when the page’s query did not ask for one', () => {
    render(<SongCard song={song()} />)
    expect(screen.queryByTestId('song-card-suggestions')).toBeNull()
  })
})

describe('every page that renders song cards asks for the count', () => {
  const root = join(__dirname, '..', '..')
  for (const file of [
    'src/app/songs/page.tsx',
    'src/app/mine/page.tsx',
    'src/app/favs/page.tsx',
    'src/app/pro/[username]/page.tsx',
  ]) {
    it(file, () => {
      expect(readFileSync(join(root, file), 'utf8')).toContain('${SUGGESTION_COUNT_EMBED}')
    })
  }
})
