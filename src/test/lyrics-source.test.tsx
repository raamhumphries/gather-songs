/**
 * src/test/lyrics-source.test.tsx  (v0.11.95 — m023, OT-10)
 *
 * `src/lib/lyricsSource.ts` (probe, search, reads — all soft before
 * m023) and the song-page parts in `src/c/sng/page/LyricsSource.tsx`.
 */

import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import {
  probeLyricsSourceSupport,
  searchLyricsSources,
  getLyricsSource,
  getLyricsVersions,
  songIdFromInput,
  cleanLyricsQuery,
  lyricsPreview,
  isMissingColumn,
} from '@/lib/lyricsSource'
import { LyricsCredit, LyricsVersionsCard } from '@/c/sng/page/LyricsSource'

const UUID = '0b7a1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d'

/** A fake client: every chain resolves to `result`, calls are recorded. */
function fakeDb(result: { data?: unknown; error?: unknown }, log: string[] = []) {
  const builder: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'is', 'not', 'ilike', 'order', 'limit']) {
    builder[m] = (...args: unknown[]) => { log.push(`${m}:${JSON.stringify(args)}`); return builder }
  }
  builder.maybeSingle = async () => result
  builder.then = (res: (v: unknown) => unknown) => Promise.resolve(result).then(res)
  return { from: (t: string) => { log.push(`from:${t}`); return builder } }
}

const t = (k: string) => k

describe('lyricsSource helpers', () => {
  it('probe: column present → true; missing / any error → false', async () => {
    expect(await probeLyricsSourceSupport(fakeDb({ data: [], error: null }))).toBe(true)
    expect(await probeLyricsSourceSupport(fakeDb({ data: null, error: { code: '42703' } }))).toBe(false)
    expect(await probeLyricsSourceSupport(fakeDb({ data: null, error: { code: '500' } }))).toBe(false)
    expect(isMissingColumn({ code: 'PGRST204' })).toBe(true)
  })

  it('songIdFromInput finds a song id in a pasted link', () => {
    expect(songIdFromInput(`https://gather-songs.com/en/songs/${UUID.toUpperCase()}?v=x`)).toBe(UUID)
    expect(songIdFromInput('שיר')).toBeNull()
  })

  it('cleanLyricsQuery strips filter / LIKE characters', () => {
    expect(cleanLyricsQuery(' a%b_c,(d)*: "e" ')).toBe('a b c d e')
  })

  it('search: public originals with lyrics, by title; drops rows without lyrics', async () => {
    const log: string[] = []
    const rows = [
      { id: '1', title: 'א', lyrics: 'שורה', lyrics_lang: null, writer: null },
      { id: '2', title: 'ב', lyrics: '   ', lyrics_lang: null, writer: null },
    ]
    const found = await searchLyricsSources(fakeDb({ data: rows, error: null }, log), 'שי%ר')
    expect(found.map((s) => s.id)).toEqual(['1'])
    expect(log).toEqual(expect.arrayContaining([
      'eq:["is_public",true]',
      'is:["lyrics_source_song_id",null]',
      'ilike:["title","%שי ר%"]',
    ]))
    expect(await searchLyricsSources(fakeDb({ data: rows, error: null }), 'א')).toEqual([])
  })

  it('reads fail soft before m023', async () => {
    const missing = fakeDb({ data: null, error: { code: '42703' } })
    expect(await getLyricsVersions(missing, 's1')).toEqual([])
    expect(await getLyricsSource(missing, 's1')).toBeNull()
  })

  it('lyricsPreview joins the first non-empty lines', () => {
    expect(lyricsPreview('\n א \n\nב\nג')).toBe('א / ב')
  })
})

describe('song page parts', () => {
  const source = {
    id: UUID,
    title: 'המילים של דנה',
    lyrics: 'בית',
    lyrics_lang: 'he',
    writer: { username: 'dana', display_name: 'דנה' },
  }

  it('LyricsCredit links the writer and the lyrics song', () => {
    render(<LyricsCredit source={source} locale="he" t={t} />)
    expect(screen.getByRole('link', { name: 'דנה' }).getAttribute('href')).toBe('/pro/dana')
    expect(screen.getByRole('link', { name: 'המילים של דנה' }).getAttribute('href')).toBe(`/songs/${UUID}`)
  })

  it('LyricsCredit without a username names the writer without a link', () => {
    render(<LyricsCredit source={{ ...source, writer: null }} locale="en" t={t} />)
    expect(screen.getByText('songpage.lyrics_writer_fallback')).toBeTruthy()
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.getByRole('link').getAttribute('href')).toBe(`/en/songs/${UUID}`)
  })

  it('LyricsVersionsCard lists versions and hides when empty', () => {
    const { container, rerender } = render(<LyricsVersionsCard items={[]} locale="he" t={t} />)
    expect(container.innerHTML).toBe('')
    rerender(
      <LyricsVersionsCard
        items={[{ id: 'v1', title: 'גרסת רוק', maker: { username: 'ron', display_name: null } }]}
        locale="he"
        t={t}
      />,
    )
    expect(screen.getByRole('heading', { name: 'songpage.lyrics_versions_heading' })).toBeTruthy()
    const link = screen.getByRole('link')
    expect(link.getAttribute('href')).toBe('/songs/v1')
    expect(link.textContent).toBe('גרסת רוקron')
  })
})
