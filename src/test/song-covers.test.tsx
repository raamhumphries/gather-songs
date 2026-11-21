/**
 * src/test/song-covers.test.tsx  (v0.11.132)
 *
 * Generated song covers (src/lib/covers + src/c/ui/SongCover.tsx):
 *   - deterministic (server and browser must agree — hydration);
 *   - pinned seeds / automatic styles, so a refactor cannot silently give
 *     every existing song a different cover;
 *   - the genre picks only the colours, never the style;
 *   - every genre in GENRES has a colour family, and close families stay
 *     apart; unknown / empty genre → neutral;
 *   - stage 2 inputs (style, variant) already behave;
 *   - output stays small and the data URI is well-formed;
 *   - the places that show a song thumbnail fall back to the generated
 *     cover only when there is no uploaded image.
 */
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/sb/client', () => ({ createClient: () => ({ from: () => ({}) }) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

import {
  COVER_GENRES, COVER_NEUTRAL, COVER_STYLE_KEYS,
  coverAutoStyle, coverBase64Uri, coverDataUri, coverPalette, coverRng, coverSeed, generateCoverSvg, genreFamily, svgToDataUri,
} from '@/lib/covers'
import { hex } from '@/lib/covers/palette'
import { GENRES } from '@/lib/constants'
import { SongCover } from '@/c/ui/SongCover'
import { SongCard } from '@/c/sng/SongCard'
import { ProfileCredits } from '@/c/pro/ProfileCredits'
import { DashOpenCalls } from '@/c/dash/DashOpenCalls'
import { KeepListening } from '@/c/sng/page/KeepListening'
import type { SongWithProfile } from '@/t/database'

const ID = '7f3a9c21-0b4e-4a6c-9d2f-1e8b3c5a7d90'

describe('the generator', () => {
  it('is deterministic — same input, same SVG', () => {
    for (const genre of ['רוק', null, 'לא ז׳אנר']) {
      expect(generateCoverSvg({ id: ID, genre })).toBe(generateCoverSvg({ id: ID, genre }))
    }
    expect(coverDataUri({ id: ID, genre: 'פופ' })).toBe(svgToDataUri(generateCoverSvg({ id: ID, genre: 'פופ' })))
  })

  it('keeps every existing song on the cover it was given (pinned)', () => {
    const pinned: Array<[string, number, string, number, string]> = [
      ['7f3a9c21-0b4e-4a6c-9d2f-1e8b3c5a7d90', 2983693331, 'lissajous', 92687784, 'lissajous'],
      ['b20e4d18-6c3a-4f1b-8e7d-2a9c5b0e4f13', 4092812432, 'ripples', 223223127, 'radial'],
      ['0c55e8b3-2f9d-4a7c-8b1e-5d3a0f6c9e46', 3042740014, 'lissajous', 1417324637, 'radial'],
      ['5e2b90c4-9c3f-4d8a-a6e2-1b7d4f0c8e68', 3914127907, 'ripples', 3349639864, 'staff'],
      ['e03bc915-2c9e-4f7b-8a5d-6d0f3b8e2c7f', 2657523625, 'bauhaus', 3463848366, 'landscape'],
    ]
    for (const [id, seed, style, seed3, style3] of pinned) {
      expect(coverSeed(id)).toBe(seed)
      expect(coverAutoStyle(id)).toBe(style)
      expect(coverSeed(id, 3)).toBe(seed3)
      expect(coverAutoStyle(id, 3)).toBe(style3)
    }
  })

  it('the genre changes the colours, never the style', () => {
    const style = coverAutoStyle(ID)
    for (const genre of [...GENRES, null]) {
      const svg = generateCoverSvg({ id: ID, genre })
      // forcing the auto style gives the identical document
      expect(generateCoverSvg({ id: ID, genre, style })).toBe(svg)
    }
    expect(generateCoverSvg({ id: ID, genre: 'רוק' })).not.toBe(generateCoverSvg({ id: ID, genre: 'פופ' }))
  })

  it('uses all nine styles across songs', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 400; i++) seen.add(coverAutoStyle(`song-${i}`))
    expect([...seen].sort()).toEqual([...COVER_STYLE_KEYS].sort())
  })

  it('every style draws a clean SVG document', () => {
    for (const style of COVER_STYLE_KEYS) {
      for (let i = 0; i < 12; i++) {
        const svg = generateCoverSvg({ id: `${style}-${i}`, genre: GENRES[i % GENRES.length], style })
        expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
        expect(svg.endsWith('</svg>')).toBe(true)
        expect(svg).not.toMatch(/NaN|undefined|Infinity|null/)
        const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
        expect(doc.querySelector('parsererror')).toBeNull()
      }
    }
  })

  it('stays small — a /songs page holds up to 48 covers inline', () => {
    for (const style of COVER_STYLE_KEYS) {
      let total = 0
      for (let i = 0; i < 20; i++) total += coverDataUri({ id: `size-${style}-${i}`, genre: 'רוק', style }).length
      expect(total / 20).toBeLessThan(9000)
    }
  })

  it('the paper grain can be turned off', () => {
    expect(generateCoverSvg({ id: ID })).toContain('feTurbulence')
    expect(generateCoverSvg({ id: ID, grain: false })).not.toContain('feTurbulence')
  })
})

describe('colours', () => {
  it('every genre in GENRES has a colour family; empty / unknown → neutral', () => {
    for (const g of GENRES) expect(COVER_GENRES[g]).toBeDefined()
    expect(Object.keys(COVER_GENRES).length).toBe(GENRES.length)
    expect(genreFamily(null)).toBe(COVER_NEUTRAL)
    expect(genreFamily('')).toBe(COVER_NEUTRAL)
    expect(genreFamily('Rock')).toBe(COVER_NEUTRAL)
    const r1 = coverRng(coverSeed(ID)), r2 = coverRng(coverSeed(ID))
    expect(coverPalette('מישהו המציא', r1)).toEqual(coverPalette(null, r2))
  })

  it('families stay apart: vivid genres by hue, muted ones by saturation', () => {
    const entries = Object.entries(COVER_GENRES)
    for (let i = 0; i < entries.length; i++) {
      for (let j = i + 1; j < entries.length; j++) {
        const [a, [ha, sa]] = entries[i]
        const [b, [hb, sb]] = entries[j]
        const dh = Math.min(Math.abs(ha - hb), 360 - Math.abs(ha - hb))
        const ds = Math.abs(sa - sb)
        expect(dh >= 18 || ds >= 20, `${a} / ${b} are too close`).toBe(true)
      }
    }
  })

  it('a song stays inside its genre family', () => {
    for (let i = 0; i < 200; i++) {
      const P = coverPalette('רוק', coverRng(coverSeed(`fam-${i}`)))
      const d = Math.min(Math.abs(P.h - 0), 360 - Math.abs(P.h - 0))
      expect(d).toBeLessThanOrEqual(7)
    }
  })

  it('hex() converts hsl correctly', () => {
    expect(hex(0, 100, 50)).toBe('#ff0000')
    expect(hex(120, 100, 25)).toBe('#008000')
    expect(hex(240, 100, 50)).toBe('#0000ff')
    expect(hex(0, 0, 100)).toBe('#ffffff')
    expect(hex(-120, 100, 50)).toBe('#0000ff')
  })
})

describe('stage 2 inputs (owner picks a style / shuffles)', () => {
  it('a chosen style wins; an unknown one falls back to the automatic style', () => {
    const auto = coverAutoStyle(ID)
    const other = COVER_STYLE_KEYS.find((s) => s !== auto)!
    expect(generateCoverSvg({ id: ID, style: other })).not.toBe(generateCoverSvg({ id: ID }))
    expect(generateCoverSvg({ id: ID, style: 'nope' })).toBe(generateCoverSvg({ id: ID }))
  })

  it('variant 0 is the song itself; other variants differ', () => {
    expect(generateCoverSvg({ id: ID, variant: 0 })).toBe(generateCoverSvg({ id: ID }))
    expect(generateCoverSvg({ id: ID, variant: -2 })).toBe(generateCoverSvg({ id: ID }))
    expect(generateCoverSvg({ id: ID, variant: 1 })).not.toBe(generateCoverSvg({ id: ID }))
    expect(generateCoverSvg({ id: ID, variant: 1 })).not.toBe(generateCoverSvg({ id: ID, variant: 2 }))
  })
})

describe('data URIs', () => {
  it('percent-encodes what an attribute needs and round-trips', () => {
    const svg = generateCoverSvg({ id: ID, genre: 'ים-תיכונית' })
    const uri = coverDataUri({ id: ID, genre: 'ים-תיכונית' })
    expect(uri.startsWith('data:image/svg+xml,')).toBe(true)
    const body = uri.slice('data:image/svg+xml,'.length)
    expect(body).not.toMatch(/["#<>]/)
    expect(decodeURIComponent(body)).toBe(svg)
  })

  it('base64 form (link previews) round-trips', () => {
    const uri = coverBase64Uri({ id: ID, genre: 'פופ' })
    expect(uri.startsWith('data:image/svg+xml;base64,')).toBe(true)
    expect(atob(uri.slice('data:image/svg+xml;base64,'.length))).toBe(generateCoverSvg({ id: ID, genre: 'פופ' }))
  })
})

describe('where songs show a thumbnail', () => {
  const card = (over: Partial<Record<string, unknown>> = {}) => ({
    id: 's1', owner_id: 'o', title: 'שיר', description: null, song_type: 'complete_song', readiness: 'demo', genre: 'רוק',
    duration_seconds: null, lyrics: null, lyrics_lang: null, contract_type: 'A', youtube_url: null, spotify_url: null,
    suno_url: null, suno_embed_url: null, cover_url: null, is_public: true, play_count: 0, average_rating: null, rating_count: 0,
    created_at: '2026-11-21', updated_at: '2026-11-21', profiles: { id: 'o', username: 'dana', display_name: 'דנה', avatar_url: null },
    song_tags: [], song_files: [], ...over,
  }) as unknown as SongWithProfile

  it('SongCover: decorative img with the song\'s data URI', () => {
    const { container } = render(<SongCover songId="s1" genre="רוק" className="w-10" />)
    const img = container.querySelector('img')!
    expect(img.getAttribute('alt')).toBe('')
    expect(img.getAttribute('aria-hidden')).toBe('true')
    expect(img.getAttribute('src')).toBe(coverDataUri({ id: 's1', genre: 'רוק' }))
    expect(img.getAttribute('loading')).toBe('lazy')
    expect(img.className).toContain('object-cover')
  })

  it('song card: generated cover without an upload, the upload when there is one', () => {
    const { container, rerender } = render(<SongCard song={card()} />)
    expect(container.querySelector('img[data-song-cover]')?.getAttribute('src')).toBe(coverDataUri({ id: 's1', genre: 'רוק' }))
    rerender(<SongCard song={card({ cover_url: 'https://cdn.test/c.jpg' })} />)
    expect(container.querySelector('img[data-song-cover]')).toBeNull()
    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://cdn.test/c.jpg')
    // the title is still plain text next to the cover
    expect(screen.getByText('שיר')).toBeTruthy()
  })

  it('profile credits, open calls and "keep listening" use the generated cover', () => {
    const credit = { songId: 'c1', title: 'קרדיט', coverUrl: null, genre: 'ג\'אז', ownerName: 'דנה', ownerUsername: 'dana', roles: [], createdAt: '2026-11-01' }
    const a = render(<ProfileCredits credits={[credit]} locale="he" t={(k) => k} />)
    expect(a.container.querySelector('img[data-song-cover]')?.getAttribute('src')).toBe(coverDataUri({ id: 'c1', genre: 'ג\'אז' }))
    a.unmount()

    const call = { id: 'o1', title: 'קול קורא', coverUrl: null, genre: 'פופ', ownerName: 'דנה', ownerUsername: 'dana', call: { roles: ['גיטריסט/ית'], note: null, since: null }, matched: [] }
    const b = render(<DashOpenCalls calls={[call]} locale="he" t={(k) => k} />)
    expect(b.container.querySelector('img[data-song-cover]')?.getAttribute('src')).toBe(coverDataUri({ id: 'o1', genre: 'פופ' }))
    b.unmount()

    const c = render(<KeepListening more={[{ id: 'k1', title: 'עוד', coverUrl: null, byline: null, genre: 'רגאיי' }]} similar={[]} creatorName="נועה" creatorUsername="noa" />)
    expect(c.container.querySelector('img[data-song-cover]')?.getAttribute('src')).toBe(coverDataUri({ id: 'k1', genre: 'רגאיי' }))
  })
})
