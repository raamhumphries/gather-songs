/**
 * src/test/image-alt.test.tsx  (v0.11.149 — A11Y-1, m037 / OT-28)
 *
 * A member's description of an uploaded image (WCAG 2.1 1.1.1): the
 * helpers, the field, and what m037 says. The profile form's save payload
 * is pinned in profile-edit-form.render.test.tsx.
 */
import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))
vi.mock('@/lib/sb/client', () => ({ createClient: () => ({ from: () => ({}) }) }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/',
}))

import { IMAGE_ALT_MAX, cleanImageAlt, getProfileImageAlts, imageAltSupported, imageAltText } from '@/lib/imageAlt'
import { ImageAltInput } from '@/c/ui/ImageAltInput'
import { ImageUploadField } from '@/c/pro/ImageUploadField'
import { SongCard } from '@/c/sng/SongCard'
import { SongHero } from '@/c/sng/page/SongHero'
import { ProfileHero } from '@/c/pro/ProfileHero'
import type { SongWithProfile } from '@/t/database'

describe('cleanImageAlt / imageAltText', () => {
  it('trims, collapses spaces, stores nothing for an empty field', () => {
    expect(cleanImageAlt('  להקה   על  במה ')).toBe('להקה על במה')
    expect(cleanImageAlt('   ')).toBeNull()
    expect(cleanImageAlt(null)).toBeNull()
    expect(cleanImageAlt(undefined)).toBeNull()
  })

  it('cuts to the database limit', () => {
    expect(cleanImageAlt('א'.repeat(IMAGE_ALT_MAX + 50))?.length).toBe(IMAGE_ALT_MAX)
  })

  it('the description wins; otherwise the place keeps what it said before', () => {
    expect(imageAltText('נועה עם גיטרה', 'נועה')).toBe('נועה עם גיטרה')
    expect(imageAltText(null, 'נועה')).toBe('נועה')
    expect(imageAltText('  ', '')).toBe('')
  })
})

describe('before m037 runs', () => {
  it('imageAltSupported is false on any error', async () => {
    const client = { from: () => ({ select: () => ({ limit: async () => ({ error: { code: '42703' } }) }) }) }
    expect(await imageAltSupported(client as never)).toBe(false)
    const ok = { from: () => ({ select: () => ({ limit: async () => ({ error: null }) }) }) }
    expect(await imageAltSupported(ok as never)).toBe(true)
  })

  it('getProfileImageAlts answers nulls instead of failing the profile page', async () => {
    const client = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: { code: '42703' } }) }) }) }) }
    expect(await getProfileImageAlts(client as never, 'p')).toEqual({ avatar: null, cover: null })
  })
})

describe('<ImageAltInput>', () => {
  it('a labelled, optional, length-limited field that reports what is typed', async () => {
    const onChange = vi.fn()
    render(<ImageAltInput value="" onChange={onChange} />)
    const input = screen.getByLabelText('image_alt.label') as HTMLInputElement
    expect(input.maxLength).toBe(IMAGE_ALT_MAX)
    expect(input.required).toBe(false)
    expect(input.getAttribute('aria-describedby')).toBeTruthy()
    await userEvent.type(input, 'א')
    expect(onChange).toHaveBeenCalledWith('א')
  })

  it('takes a label that says which image, where the image is not beside it', () => {
    render(<ImageAltInput value="" onChange={() => {}} label="תיאור עטיפת השיר" />)
    expect(screen.getByLabelText('תיאור עטיפת השיר')).toBeTruthy()
  })
})

describe('<ImageUploadField> with a description', () => {
  const base = { label: 'תמונה', hint: 'רמז', shape: 'square' as const, onSelect: () => {} }

  it('no image → no description field', () => {
    render(<ImageUploadField {...base} previewUrl={null} alt={{ value: '', onChange: () => {} }} />)
    expect(screen.queryByLabelText('image_alt.label')).toBeNull()
  })

  it('an image → the field, and the preview is read with the description', () => {
    const { container } = render(<ImageUploadField {...base} previewUrl="blob:x" alt={{ value: 'נועה עם גיטרה', onChange: () => {} }} />)
    expect(screen.getByLabelText('image_alt.label')).toBeTruthy()
    expect(container.querySelector('img')?.getAttribute('alt')).toBe('נועה עם גיטרה')
  })

  it('without the alt prop (before m037) it is exactly as before', () => {
    const { container } = render(<ImageUploadField {...base} previewUrl="blob:x" />)
    expect(screen.queryByLabelText('image_alt.label')).toBeNull()
    expect(container.querySelector('img')?.getAttribute('alt')).toBe('')
  })
})

describe('db/m037_image_descriptions.sql', () => {
  const sql = readFileSync(path.resolve(__dirname, '../../db/m037_image_descriptions.sql'), 'utf-8').replace(/--.*$/gm, '')

  it('three optional columns, each limited to 300 characters', () => {
    for (const [table, col] of [['songs', 'cover_alt'], ['profiles', 'avatar_alt'], ['profiles', 'cover_alt']]) {
      expect(sql).toMatch(new RegExp(`ALTER TABLE public\\.${table}\\s+ADD COLUMN IF NOT EXISTS ${col}\\s+TEXT;`))
      expect(sql).toMatch(new RegExp(`CHECK \\(${col} IS NULL OR char_length\\(${col}\\) <= 300\\)`))
    }
  })

  it('grants UPDATE on the two profile columns (profiles is per-column since m034 — Convention #29)', () => {
    expect(sql).toMatch(/GRANT UPDATE \(avatar_alt, cover_alt\) ON public\.profiles TO authenticated;/)
  })

  it('touches nothing else on profiles', () => {
    expect(sql).not.toMatch(/REVOKE/)
    expect(sql).not.toMatch(/DROP COLUMN/)
  })
})

describe('what a screen reader hears where an uploaded image is shown', () => {
  const card = (over: Record<string, unknown> = {}) => ({
    id: 's1', owner_id: 'o', title: 'שיר', description: null, song_type: 'complete_song', readiness: 'demo', genre: 'רוק',
    duration_seconds: null, lyrics: null, lyrics_lang: null, contract_type: 'A', youtube_url: null, spotify_url: null,
    suno_url: null, suno_embed_url: null, cover_url: 'https://cdn.test/c.jpg', is_public: true, play_count: 0, average_rating: null,
    rating_count: 0, created_at: '2026-11-21', updated_at: '2026-11-21', profiles: { id: 'o', username: 'dana', display_name: 'דנה', avatar_url: null },
    song_tags: [], song_files: [], ...over,
  }) as unknown as SongWithProfile
  const coverImg = (c: HTMLElement) => c.querySelector('img[src*="cdn.test"]')

  it('song card: the description, or decorative — the title is already written beside it', () => {
    const a = render(<SongCard song={card({ cover_alt: 'להקה על במה' })} />)
    expect(coverImg(a.container)?.getAttribute('alt')).toBe('להקה על במה')
    a.unmount()
    const b = render(<SongCard song={card()} />)
    expect(coverImg(b.container)?.getAttribute('alt')).toBe('')
  })

  const heroSong = (over: Record<string, unknown> = {}) => ({
    id: 's1', title: 'שיר', cover_url: 'https://cdn.test/c.jpg', genre: 'רוק', created_at: '2026-11-21',
    play_count: 0, average_rating: null, rating_count: 0, ...over,
  })
  const hero = (song: ReturnType<typeof heroSong>) => render(
    <SongHero song={song} creator={{ username: 'dana', displayName: 'דנה' }} eyebrow="" badges={[]} isOwner={false}
      userId={null} userRating={null} saved={false} locale="he" t={(k: string) => k} />,
  )

  it('song page: the description, or the title as before', () => {
    const a = hero(heroSong({ cover_alt: 'להקה על במה' }))
    expect(coverImg(a.container)?.getAttribute('alt')).toBe('להקה על במה')
    a.unmount()
    const b = hero(heroSong())
    expect(coverImg(b.container)?.getAttribute('alt')).toBe('שיר')
  })

  const profile = (avatarAlt: string | null, coverAlt: string | null) => render(
    <ProfileHero profileId="p" username="dana" displayName="דנה" avatarUrl="https://cdn.test/a.jpg" coverUrl="https://cdn.test/b.jpg"
      city={null} avgReview={null} reviewCount={0} songCount={0} isOwnProfile={false} isAuthenticated={false}
      avatarAlt={avatarAlt} coverAlt={coverAlt} locale="he" t={(k: string) => k} />,
  )
  const imgBy = (c: HTMLElement, file: string) => c.querySelector(`img[src*="${file}"]`)

  it('profile: the photo is the description or the name; the banner is the description or decorative', () => {
    const a = profile('דנה מנגנת בגיטרה', 'נוף של ים')
    expect(imgBy(a.container, 'a.jpg')?.getAttribute('alt')).toBe('דנה מנגנת בגיטרה')
    expect(imgBy(a.container, 'b.jpg')?.getAttribute('alt')).toBe('נוף של ים')
    a.unmount()
    const b = profile(null, null)
    expect(imgBy(b.container, 'a.jpg')?.getAttribute('alt')).toBe('דנה')
    expect(imgBy(b.container, 'b.jpg')?.getAttribute('alt')).toBe('')
  })
})
