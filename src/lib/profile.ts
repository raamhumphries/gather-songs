// ============================================================
// src/lib/profile.ts (v0.11.89 — status-board U-2 / U-4)
//
// Pure helpers for the rich profile page and its edit form:
//   • SOCIAL_LINKS + safeExternalUrl — which link columns exist and
//     how a user-typed link is normalised before it is stored or
//     rendered as an <a href>.
//   • profileCompleteness — the "your profile is X% complete" meter
//     shown on your own profile, with the list of what's missing.
//   • coverStoragePath — where a banner image goes in the `avatars`
//     bucket (the bucket's INSERT policy requires the user-id folder).
// Unit tests: src/test/profile-helpers.test.ts
// ============================================================

/** The five public link columns on `profiles`, in display order. */
export const SOCIAL_LINKS = [
  { key: 'website_url', labelKey: 'profile.link_website' },
  { key: 'youtube_url', labelKey: 'profile.link_youtube' },
  { key: 'spotify_url', labelKey: 'profile.link_spotify' },
  { key: 'instagram_url', labelKey: 'profile.link_instagram' },
  { key: 'soundcloud_url', labelKey: 'profile.link_soundcloud' },
] as const

export type SocialLinkKey = (typeof SOCIAL_LINKS)[number]['key']

const MAX_URL_LENGTH = 500

/**
 * A link a user typed → an absolute http(s) URL, or `null` if it isn't
 * one. A bare host ("instagram.com/noa") gets `https://`. Anything with
 * another scheme (`javascript:`, `data:`, `mailto:` …), whitespace
 * inside, or no dot in the host is rejected — this is the perimeter for
 * user-controlled `href`s on a public page.
 */
export function safeExternalUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > MAX_URL_LENGTH || /\s/.test(trimmed)) return null
  const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
  if (hasScheme && !/^https?:\/\//i.test(trimmed)) return null
  const candidate = hasScheme ? trimmed : `https://${trimmed.replace(/^\/+/, '')}`
  try {
    const url = new URL(candidate)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    if (!url.hostname.includes('.') || url.username || url.password) return null
    return url.toString()
  } catch {
    return null
  }
}

/** One thing the owner could add to complete their profile. */
export type CompletenessItem = 'avatar' | 'cover' | 'tagline' | 'bio' | 'city' | 'expertise' | 'links'

/** "About" text shorter than this counts as not written yet. */
export const BIO_MIN_LENGTH = 40

export interface CompletenessInput {
  avatar_url: string | null | undefined
  cover_url: string | null | undefined
  bio: string | null | undefined
  city: string | null | undefined
  expertiseCount: number
  linkCount: number
  /** False until m019 adds `profiles.cover_url` — then the banner
   *  isn't counted (the owner can't add one yet). */
  coverSupported: boolean
  /** v0.11.116 — the short "about me" line; counted only once m024 adds
   *  the column (`taglineSupported`). */
  tagline?: string | null
  taglineSupported?: boolean
}

/** Percent (0–100, whole number) + missing items in suggested order. */
export function profileCompleteness(p: CompletenessInput): { percent: number; missing: CompletenessItem[] } {
  const checks: [CompletenessItem, boolean][] = [
    ['avatar', Boolean(p.avatar_url)],
    ['bio', (p.bio?.trim().length ?? 0) >= BIO_MIN_LENGTH],
    ['expertise', p.expertiseCount > 0],
    ['city', Boolean(p.city?.trim())],
    ['links', p.linkCount > 0],
  ]
  if (p.coverSupported) checks.splice(1, 0, ['cover', Boolean(p.cover_url)])
  if (p.taglineSupported) checks.splice(checks.findIndex(([i]) => i === 'bio'), 0, ['tagline', Boolean(p.tagline?.trim())])
  const done = checks.filter(([, ok]) => ok).length
  return {
    percent: Math.round((done / checks.length) * 100),
    missing: checks.filter(([, ok]) => !ok).map(([item]) => item),
  }
}

/** `{userId}/cover_{timestamp}.{ext}` — same folder rule as avatars. */
export function coverStoragePath(userId: string, fileName: string, now: number = Date.now()): string {
  const dot = fileName.lastIndexOf('.')
  const raw = dot > 0 ? fileName.slice(dot + 1) : ''
  const ext = raw.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg'
  return `${userId}/cover_${now}.${ext}`
}
