/**
 * src/test/seo.lock.test.ts  (v0.11.101 — C-9 behaviour lock)
 *
 * Written BEFORE splitting `src/lib/seo.ts` (741 lines) and run
 * unchanged after: every public builder's output is pinned by
 * snapshots (`__snapshots__/seo.lock.test.ts.snap`) across the inputs
 * that steer its branches — locale, canonical / no canonical, noindex,
 * File-Convention image vs explicit image, private vs public song,
 * durations, ratings, profile links.
 *
 * Imports go through the module paths callers use after the split
 * (`@/lib/seo` for locale + metadata, `@/lib/seoSchema` for JSON-LD);
 * before the split `seoSchema` re-exported from `seo`.
 */
import { describe, it, expect } from 'vitest'
import {
  SITE_URL, localePath, localeAbsoluteUrl, hreflangTag, buildLanguageAlternates, buildPageMetadata,
} from '@/lib/seo'
import { buildSongSchema, buildProfileSchema, buildWebsiteSchema } from '@/lib/seoSchema'

describe('locale helpers', () => {
  it('paths, absolute URLs, hreflang, alternates', () => {
    expect({
      site: SITE_URL,
      paths: ['/', '/songs', '/songs/1?v=a', '/about/', '/en/x'].flatMap((p) => [localePath(p, 'he'), localePath(p, 'en')]),
      abs: ['/', '/songs/1', '/search?q=x'].flatMap((p) => [localeAbsoluteUrl(p, 'he'), localeAbsoluteUrl(p, 'en')]),
      tags: [hreflangTag('he'), hreflangTag('en')],
      alternates: [buildLanguageAlternates('/'), buildLanguageAlternates('/songs/1')],
    }).toMatchSnapshot()
  })
})

describe('buildPageMetadata', () => {
  const base = { title: 'שיר', description: 'תיאור', brand: 'Gather Songs' }
  const cases = {
    plainHe: { ...base, canonical: '/songs/1', locale: 'he' as const },
    plainEn: { ...base, canonical: '/songs/1', locale: 'en' as const },
    noCanonical: { ...base, canonical: null, locale: 'he' as const, noindex: true },
    noindex: { ...base, canonical: '/mine', locale: 'en' as const, noindex: true },
    song: { ...base, canonical: '/songs/1', locale: 'he' as const, ogType: 'music.song' as const, useFileConventionImage: true, imageAlt: 'שיר' },
    image: { ...base, canonical: '/pro/dana', locale: 'he' as const, ogType: 'profile' as const, imageUrl: 'https://cdn.example/a.png', imageAlt: 'דנה' },
    relativeImage: { ...base, canonical: '/', locale: 'en' as const, imageUrl: '/og-x.png' },
    nullImage: { ...base, canonical: '/about', locale: 'he' as const, imageUrl: null, ogType: 'article' as const },
  }
  for (const [name, input] of Object.entries(cases)) {
    it(name, () => {
      expect(buildPageMetadata(input as Parameters<typeof buildPageMetadata>[0])).toMatchSnapshot()
    })
  }
})

describe('buildSongSchema', () => {
  const song = {
    id: 's1',
    title: 'שיר ארוך',
    description: 'על השיר',
    cover_url: 'https://cdn.example/c.jpg',
    duration_seconds: 225,
    genre: 'pop',
    lyrics_lang: 'he',
    created_at: '2026-03-01T10:00:00Z',
    is_public: true,
    average_rating: 4.5,
    rating_count: 12,
    owner: { username: 'dana', display_name: 'דנה' },
  }
  const variants: Record<string, Record<string, unknown>> = {
    full: {},
    en: {},
    private: { is_public: false },
    bareMinimum: { description: null, cover_url: null, duration_seconds: null, genre: null, lyrics_lang: null, average_rating: null, rating_count: 0, owner: { username: 'u', display_name: null } },
    hourLong: { duration_seconds: 3630 },
    shortest: { duration_seconds: 45 },
    zero: { duration_seconds: 0 },
    exactMinutes: { duration_seconds: 180 },
    noRatingsYet: { average_rating: 0, rating_count: 0 },
  }
  for (const [name, patch] of Object.entries(variants)) {
    it(name, () => {
      const input = { ...song, ...patch } as Parameters<typeof buildSongSchema>[0]
      expect(buildSongSchema(input, name === 'en' ? 'en' : 'he')).toMatchSnapshot()
    })
  }
})

describe('buildProfileSchema', () => {
  const profile = {
    username: 'dana',
    display_name: 'דנה',
    bio: 'כותבת שירים',
    avatar_url: 'https://cdn.example/a.png',
    website_url: 'https://dana.example',
    youtube_url: 'https://youtube.com/@dana',
    spotify_url: 'https://open.spotify.com/artist/x',
    instagram_url: null,
    soundcloud_url: '',
    expertise_tags: ['כתיבה', 'שירה'],
    average_review: '4.2',
    review_count: 3,
  }
  const variants: Record<string, Record<string, unknown>> = {
    full: {},
    en: {},
    sameAsUsername: { display_name: 'dana' },
    bare: { display_name: null, bio: null, avatar_url: null, website_url: null, youtube_url: null, spotify_url: null, soundcloud_url: null, expertise_tags: [], average_review: null, review_count: 0 },
  }
  for (const [name, patch] of Object.entries(variants)) {
    it(name, () => {
      const input = { ...profile, ...patch } as unknown as Parameters<typeof buildProfileSchema>[0]
      expect(buildProfileSchema(input, name === 'en' ? 'en' : 'he')).toMatchSnapshot()
    })
  }
})

describe('buildWebsiteSchema', () => {
  it('he (default) and en', () => {
    expect([buildWebsiteSchema('Gather Songs', 'שירים'), buildWebsiteSchema('Gather Songs', 'Songs', 'en')]).toMatchSnapshot()
  })
})
