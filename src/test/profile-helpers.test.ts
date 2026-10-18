/**
 * src/test/profile-helpers.test.ts  (v0.11.89 — status-board U-2 / U-4)
 *
 * Pins for `src/lib/profile.ts`: the link-safety perimeter for
 * user-controlled hrefs on public profiles, the completeness meter,
 * and the banner storage path.
 */

import { describe, it, expect } from 'vitest'
import {
  safeExternalUrl,
  profileCompleteness,
  coverStoragePath,
  SOCIAL_LINKS,
  BIO_MIN_LENGTH,
} from '@/lib/profile'

describe('safeExternalUrl', () => {
  it('accepts http(s) URLs', () => {
    expect(safeExternalUrl('https://youtube.com/@noa')).toBe('https://youtube.com/@noa')
    expect(safeExternalUrl('http://example.co.il/')).toBe('http://example.co.il/')
  })

  it('adds https:// to a bare host', () => {
    expect(safeExternalUrl('instagram.com/noa')).toBe('https://instagram.com/noa')
    expect(safeExternalUrl('  open.spotify.com/artist/1 ')).toBe('https://open.spotify.com/artist/1')
  })

  it('rejects dangerous or non-web schemes', () => {
    expect(safeExternalUrl('javascript:alert(1)')).toBeNull()
    expect(safeExternalUrl('JaVaScRiPt:alert(1)')).toBeNull()
    expect(safeExternalUrl('data:text/html,<b>x</b>')).toBeNull()
    expect(safeExternalUrl('mailto:a@b.co')).toBeNull()
    expect(safeExternalUrl('ftp://files.example.com')).toBeNull()
  })

  it('rejects junk, credentials and dot-less hosts', () => {
    expect(safeExternalUrl('')).toBeNull()
    expect(safeExternalUrl('not a url')).toBeNull()
    expect(safeExternalUrl('localhost')).toBeNull()
    expect(safeExternalUrl('https://user:pw@evil.example.com')).toBeNull()
    expect(safeExternalUrl(42)).toBeNull()
    expect(safeExternalUrl('https://x.co/' + 'a'.repeat(600))).toBeNull()
  })
})

describe('profileCompleteness', () => {
  const empty = {
    avatar_url: null, cover_url: null, bio: null, city: null,
    expertiseCount: 0, linkCount: 0, coverSupported: true,
  }

  it('is 0% with everything missing, in suggested order', () => {
    expect(profileCompleteness(empty)).toEqual({
      percent: 0,
      missing: ['avatar', 'cover', 'bio', 'expertise', 'city', 'links'],
    })
  })

  it('is 100% when everything is filled', () => {
    expect(profileCompleteness({
      avatar_url: 'a', cover_url: 'c', bio: 'x'.repeat(BIO_MIN_LENGTH), city: 'חיפה',
      expertiseCount: 2, linkCount: 1, coverSupported: true,
    })).toEqual({ percent: 100, missing: [] })
  })

  it('does not count a one-liner as an "about" section', () => {
    expect(profileCompleteness({ ...empty, bio: 'שלום' }).missing).toContain('bio')
  })

  it('leaves the banner out until m019 adds the column', () => {
    const r = profileCompleteness({ ...empty, avatar_url: 'a', coverSupported: false })
    expect(r.missing).not.toContain('cover')
    expect(r.percent).toBe(20) // 1 of 5
  })
})

describe('coverStoragePath', () => {
  it('puts the banner in the user folder (avatars bucket policy)', () => {
    expect(coverStoragePath('u1', 'Beach.JPG', 123)).toBe('u1/cover_123.jpg')
  })

  it('sanitises odd extensions', () => {
    expect(coverStoragePath('u1', 'x.p"ng', 1)).toBe('u1/cover_1.png')
    expect(coverStoragePath('u1', 'noext', 1)).toBe('u1/cover_1.jpg')
  })
})

describe('SOCIAL_LINKS', () => {
  it('lists the five public link columns once each', () => {
    expect(SOCIAL_LINKS.map(l => l.key)).toEqual([
      'website_url', 'youtube_url', 'spotify_url', 'instagram_url', 'soundcloud_url',
    ])
  })
})
