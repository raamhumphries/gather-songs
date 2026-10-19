import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDuration(seconds: number | null): string {
  // v0.11.95 — whole seconds only (the song page passed raw
  // `audio.currentTime`, showing "0:2.200753"); Infinity / NaN (live
  // streams, unknown length) read as unknown.
  if (!seconds || !Number.isFinite(seconds)) return '--:--'
  const whole = Math.floor(seconds)
  const m = Math.floor(whole / 60)
  const s = whole % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

// v0.11.58 — relative-date strings split per locale. The function
// stays single-arg backward-compatible (defaulting to Hebrew so any
// caller that still uses `formatRelativeDate(date)` keeps working)
// AND accepts an optional `locale` so callers with access to the
// active locale (via useTranslation() / getServerT()) can render
// in the user's language.
const RELATIVE_DATE_STRINGS = {
  he: {
    now:           'עכשיו',
    minutesAgo:    (n: number) => `לפני ${n} דקות`,
    hoursAgo:      (n: number) => `לפני ${n} שעות`,
    yesterday:     'אתמול',
    daysAgo:       (n: number) => `לפני ${n} ימים`,
    weeksAgo:      (n: number) => `לפני ${n} שבועות`,
    monthsAgo:     (n: number) => `לפני ${n} חודשים`,
    yearsAgo:      (n: number) => `לפני ${n} שנים`,
  },
  en: {
    now:           'just now',
    // English uses Intl.PluralRules behaviour implicitly via the
    // ternary — for 1 we say "1 minute ago", otherwise "N minutes ago".
    minutesAgo:    (n: number) => (n === 1 ? '1 minute ago' : `${n} minutes ago`),
    hoursAgo:      (n: number) => (n === 1 ? '1 hour ago' : `${n} hours ago`),
    yesterday:     'yesterday',
    daysAgo:       (n: number) => (n === 1 ? '1 day ago' : `${n} days ago`),
    weeksAgo:      (n: number) => (n === 1 ? '1 week ago' : `${n} weeks ago`),
    monthsAgo:     (n: number) => (n === 1 ? '1 month ago' : `${n} months ago`),
    yearsAgo:      (n: number) => (n === 1 ? '1 year ago' : `${n} years ago`),
  },
} as const

export function formatRelativeDate(dateString: string, locale: 'he' | 'en' = 'he'): string {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
  const diffMinutes = Math.floor(diffMs / (1000 * 60))

  const s = RELATIVE_DATE_STRINGS[locale]

  if (diffMinutes < 1) return s.now
  if (diffMinutes < 60) return s.minutesAgo(diffMinutes)
  if (diffHours < 24) return s.hoursAgo(diffHours)
  if (diffDays === 1) return s.yesterday
  if (diffDays < 7) return s.daysAgo(diffDays)
  if (diffDays < 30) return s.weeksAgo(Math.floor(diffDays / 7))
  if (diffDays < 365) return s.monthsAgo(Math.floor(diffDays / 30))
  return s.yearsAgo(Math.floor(diffDays / 365))
}

// ──────────────────────────────────────────────────────────────
// Absolute date helpers — Asia/Jerusalem timezone always
// (the platform is Israeli, the upload timestamp is part of the
// song's copyright record, and that record IS in Israeli civil time
// regardless of where the viewer is). Display LOCALE flips:
// `he-IL` for Hebrew users (DD.MM.YYYY) and `en-GB` for English
// users (DD/MM/YYYY — same date order, Western numerals, English
// month names where applicable). We deliberately don't use `en-US`
// (MM/DD/YYYY) because the audience is Israeli; even when the UI
// is English, the conventions surrounding the date should match
// the country the platform serves (UK / EU format).
//
// v0.11.58 — both helpers now accept an optional `locale` param
// (defaults to 'he' for backward-compat). The function names keep
// the `IL` suffix because the *timezone* is the IL bit, not the
// locale tag.
// ──────────────────────────────────────────────────────────────

const ABSOLUTE_DATE_LOCALE_TAG: Record<'he' | 'en', string> = {
  he: 'he-IL',
  en: 'en-GB',
}

export function formatAbsoluteDateIL(dateString: string, locale: 'he' | 'en' = 'he'): string {
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(ABSOLUTE_DATE_LOCALE_TAG[locale], {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Jerusalem',
  }).format(date)
}

export function formatAbsoluteDateTimeIL(dateString: string, locale: 'he' | 'en' = 'he'): string {
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat(ABSOLUTE_DATE_LOCALE_TAG[locale], {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jerusalem',
  }).format(date)
}

// v0.11.95 — one pattern for every YouTube link shape we accept: watch
// (also when `v` isn't the first parameter, e.g. `?feature=share&v=`),
// youtu.be, shorts, live, embed, music.youtube, youtube-nocookie.
// Before, shorts / live / `?feature=…&v=` links never played on the
// song page. Same rules as `checkYouTubeLink` in `src/lib/mediaLinks.ts`.
const YOUTUBE_ID_RE =
  /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/i

export function getYouTubeEmbedUrl(url: string): string | null {
  const match = url.match(YOUTUBE_ID_RE)
  return match ? `https://www.youtube.com/embed/${match[1]}` : null
}

// ──────────────────────────────────────────────────────────────
// getYouTubeVideoId (0.11.49)
//
// Returns the 11-char (or longer-form) video id from any of:
//   - https://www.youtube.com/watch?v={id}
//   - https://youtu.be/{id}
//   - https://www.youtube.com/embed/{id}
//   - https://music.youtube.com/watch?v={id}
//   - https://www.youtube.com/shorts/{id}
//
// Returns null on no match. Used by `resolveSource()` to feed the
// YouTube IFrame Player API in Listening Mode — the API needs the
// raw video id, NOT the /embed URL.
// ──────────────────────────────────────────────────────────────
export function getYouTubeVideoId(url: string): string | null {
  return url.match(YOUTUBE_ID_RE)?.[1] ?? null
}

// v0.11.95 — also the localised form Spotify gives Israeli users
// (`open.spotify.com/intl-he/track/…`), which never played before.
const SPOTIFY_RE = /spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist)\/([a-zA-Z0-9]+)/i

export function getSpotifyEmbedUrl(url: string): string | null {
  const match = url.match(SPOTIFY_RE)
  if (match) return `https://open.spotify.com/embed/${match[1]}/${match[2]}`
  return null
}

// ──────────────────────────────────────────────────────────────
// getSpotifyEmbedUri (0.11.49)
//
// Returns Spotify's canonical resource URI string in the
// `spotify:{type}:{id}` shape that the Spotify IFrame API
// expects as the `uri` option of `IFrameAPI.createController()` /
// `controller.loadUri()`. Examples:
//   https://open.spotify.com/track/abc123      → spotify:track:abc123
//   https://open.spotify.com/album/xyz         → spotify:album:xyz
//   https://open.spotify.com/playlist/foo      → spotify:playlist:foo
//
// IMPORTANT for the Listening Mode use case: only `track` URIs are
// suitable for auto-advance — playlists/albums have their own
// internal advance behaviour and would compete with our queue. The
// caller (`resolveSource`) filters to tracks only.
// ──────────────────────────────────────────────────────────────
export function getSpotifyEmbedUri(url: string): { kind: 'track' | 'album' | 'playlist'; uri: string } | null {
  const match = url.match(SPOTIFY_RE)
  if (!match) return null
  const kind = match[1] as 'track' | 'album' | 'playlist'
  const id = match[2]
  return { kind, uri: `spotify:${kind}:${id}` }
}

// ──────────────────────────────────────────────────────────────
// Suno helpers (0.11.45 → 0.11.47 → 0.11.50)
//
// HISTORY:
//   0.11.45 — store a single `suno_url` and iframe Suno's
//             /embed/{id} URL. BROKEN: Suno's embed page refuses
//             cross-origin framing in browsers with strict
//             third-party cookie policies (= the default in
//             Chrome and Safari as of 2026), so the slot was
//             blank.
//   0.11.47 — single `suno_url`, ditch the iframe, extract the
//             song id and stream `https://cdn1.suno.ai/{id}.mp3`
//             through native <audio>. Worked beautifully until…
//   0.11.50 — …Suno started shipping song-page URLs that carry
//             extra slug/segments AFTER the bare id (a UX choice
//             on their end), so the id-extraction regex started
//             returning slugs instead of UUIDs and the derived
//             CDN URL 404'd. The embed URL (from Suno's
//             Share → Embed dialog) stayed canonical because Suno
//             intentionally keeps it minimal for third-party
//             iframes. Maintainer empirically confirmed: page URL
//             → link works / player broken; embed URL → player
//             works (whether via the iframe path or via CDN
//             id-extraction) / link broken.
//
// CURRENT MODEL (0.11.50):
//   The DB carries TWO columns: `suno_url` (the song-page URL,
//   used as a link target) and `suno_embed_url` (the iframe src,
//   typically from Suno's Share → Embed dialog). Either or both
//   may be null. The single-song page on /songs/{id} renders an
//   <iframe src={suno_embed_url}> when an embed URL is present —
//   we no longer try to be cleverer than Suno about deriving an
//   embed from a page URL — and the "פתח ב-Suno" button points
//   to `suno_url`.
//
//   For BACKWARD COMPAT with songs created before 0.11.50 (which
//   have only `suno_url`), `getSunoEmbedSrc()` falls back to
//   deriving `https://suno.com/embed/{id}` if no explicit embed
//   URL is set. Likewise `getSunoPageUrl()` falls back to
//   deriving `https://suno.com/song/{id}` from an embed URL.
//   Neither fallback is as reliable as user-supplied URLs — the
//   UI nudges song owners to fill in both fields on their old
//   songs via a hint on the song page.
//
//   ListeningMode (the radio player on /songs) is a separate
//   case: it still needs auto-advance which iframes can't
//   provide, so its driver continues to use the legacy CDN
//   id-extraction path on `suno_url`. Songs whose page URL no
//   longer yields a working CDN URL skip silently to the next
//   track — same fail-soft behaviour as YouTube/Spotify errors.
//   See `src/lib/media/resolveSource.ts`.
// ──────────────────────────────────────────────────────────────

/**
 * Extract the bare song-id from any Suno URL shape we've ever
 * seen — `/song/{id}`, `/s/{id}`, `/embed/{id}`, on `suno.com`
 * or the legacy `app.suno.ai`. Note that Suno's modern song-page
 * URLs sometimes carry an extra slug AFTER the id (e.g.
 * `/song/my-song-title-{id}`) which this helper does NOT split
 * out — see the new 0.11.50 explicit-embed-URL path for the
 * cases where id-extraction can't be trusted.
 */
export function getSunoSongId(url: string): string | null {
  // v0.11.95 — a UUID anywhere in a Suno URL wins: page URLs with a
  // slug before the id (`/song/my-title-<uuid>`) used to yield the slug.
  if (/(?:suno\.com|suno\.ai)\//i.test(url)) {
    const uuid = url.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)
    if (uuid) return uuid[0]
  }
  const match = url.match(
    /(?:suno\.com|app\.suno\.ai)\/(?:song|s|embed)\/([A-Za-z0-9-]+)/i,
  )
  return match ? match[1] : null
}

/**
 * Derive Suno's documented public CDN audio URL from any Suno
 * URL. Used by ListeningMode (which needs a native <audio>
 * element for `ended`-event auto-advance). 0.11.47 introduced
 * this; 0.11.50 keeps it for ListeningMode only — the single-
 * song page uses the iframe path instead. Returns null when the
 * URL is unparseable.
 */
export function getSunoAudioUrl(url: string): string | null {
  const id = getSunoSongId(url)
  return id ? `https://cdn1.suno.ai/${id}.mp3` : null
}

/**
 * Permissive input normalisation for the UPLOAD/EDIT form.
 * Suno's Share → Embed dialog gives users an `<iframe …>` HTML
 * snippet, not a bare URL. Rather than scolding them for
 * pasting "the wrong thing", we extract the `src` attribute
 * automatically. Returns the trimmed input as-is if no iframe
 * tag is detected.
 */
export function normalizeSunoEmbedInput(input: string): string {
  const trimmed = input.trim()
  if (!trimmed) return ''
  // Match either single- or double-quoted src in any <iframe> tag.
  const m = trimmed.match(/<iframe\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i)
  if (m) return m[1]
  return trimmed
}

/**
 * Pick the URL suitable for the in-page player iframe.
 * Prefers `suno_embed_url` (what the user explicitly pasted
 * from Suno's embed dialog). Falls back to deriving an embed
 * URL from the song id in `suno_url` — only there for backward
 * compatibility with rows created before 0.11.50; the song page
 * surfaces a hint to the owner to fill in the embed field on
 * such rows.
 */
export function getSunoEmbedSrc(input: {
  suno_url?: string | null
  suno_embed_url?: string | null
}): string | null {
  const explicit = input.suno_embed_url?.trim()
  if (explicit) return explicit
  const fromPage = input.suno_url ? getSunoSongId(input.suno_url) : null
  return fromPage ? `https://suno.com/embed/${fromPage}` : null
}

/**
 * Pick the URL suitable for the "פתח ב-Suno" link button.
 * Prefers `suno_url` (the song-page URL the user pasted).
 * Falls back to deriving a `/song/{id}` URL from the id in
 * `suno_embed_url` for owners who only filled in one field.
 */
export function getSunoPageUrl(input: {
  suno_url?: string | null
  suno_embed_url?: string | null
}): string | null {
  const explicit = input.suno_url?.trim()
  if (explicit) return explicit
  const fromEmbed = input.suno_embed_url ? getSunoSongId(input.suno_embed_url) : null
  return fromEmbed ? `https://suno.com/song/${fromEmbed}` : null
}

/**
 * @deprecated since 0.11.47 — Suno's `/embed/{id}` page is not
 * embeddable as a cross-origin iframe in modern browsers (X-Frame /
 * third-party cookie restrictions). 0.11.50 partially walked this
 * back: when the song owner explicitly supplies the embed URL
 * from Suno's own Share → Embed dialog the iframe DOES render
 * (Suno's dialog issues a key/token that the bare URL lacks).
 * Use `getSunoEmbedSrc(song)` to pick the right URL for the
 * player; use `getSunoAudioUrl(url)` if you genuinely need the
 * CDN URL (ListeningMode does). Kept exported for back-compat.
 */
export function getSunoEmbedUrl(url: string): string | null {
  const id = getSunoSongId(url)
  return id ? `https://suno.com/embed/${id}` : null
}

export function isExternalUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://')
}

export function truncate(str: string, length: number): string {
  if (str.length <= length) return str
  return str.slice(0, length) + '...'
}

/**
 * Word-boundary truncation for SEO meta descriptions (v0.11.69).
 *
 * The 150–160 character window is Google's documented sweet spot — long
 * enough to convey context, short enough that the snippet isn't truncated
 * mid-thought on the SERP. Hard-cutting at exactly 160 chars often slices
 * a word in half ("...the studio collabor"), which reads as noise to both
 * humans and ranking models. This helper finds the last whitespace before
 * the limit and cuts there, appending a single `…` (U+2026 horizontal
 * ellipsis — one character, not three dots) so the snippet ends cleanly.
 *
 * Behaviour:
 *   - Empty / null-ish input → returns the input unchanged (caller's
 *     responsibility to substitute a fallback before calling).
 *   - Length ≤ maxLen → returns the string as-is, no ellipsis added.
 *   - No whitespace before maxLen (single very long token) → hard cut at
 *     maxLen, ellipsis appended. Better than returning a 400-char token.
 *   - Trailing whitespace before the cut point → trimmed before the
 *     ellipsis to avoid `word …` (space-ellipsis) artifacts.
 *
 * Why a separate helper from `truncate()` above:
 *   - `truncate()` uses `...` (three ASCII dots), which renders as three
 *     glyphs on most fonts and counts as 3 chars against any downstream
 *     budget. SEO meta uses `…` (the typographic ellipsis), which renders
 *     as one glyph and counts as 1 char.
 *   - `truncate()` is word-blind. For SEO snippets that's a regression.
 *   - Keeping `truncate()` unchanged preserves byte-identical behaviour
 *     for its existing callers (tag overflow handling in song cards, etc.).
 *
 * Used by every `generateMetadata` that builds an `openGraph.description`
 * or `twitter.description` from user-authored content (song descriptions,
 * profile bios). Static UI strings come from the dictionary and are
 * already pre-sized to the target window — no truncation needed.
 */
export function truncateDescription(text: string, maxLen: number = 160): string {
  if (!text) return text
  if (text.length <= maxLen) return text
  const slice = text.slice(0, maxLen)
  const lastSpace = slice.lastIndexOf(' ')
  // If there's no whitespace at all in the window, just hard-cut.
  // This is rare (URLs in descriptions, single very long tokens) but
  // returning the entire string would defeat the truncation budget.
  const cutAt = lastSpace > 0 ? lastSpace : maxLen
  return slice.slice(0, cutAt).trimEnd() + '…'
}

export function generateStoragePath(userId: string, songId: string, fileName: string): string {
  const sanitized = fileName.replace(/[^a-zA-Z0-9._-]/g, '_')
  return `${userId}/${songId}/${Date.now()}_${sanitized}`
}

export function generateAvatarPath(userId: string, fileName: string): string {
  const ext = fileName.split('.').pop() || 'jpg'
  return `${userId}/avatar_${Date.now()}.${ext}`
}

// ──────────────────────────────────────────────────────────────
// shuffle (0.11.46)
//
// Fisher–Yates / Knuth shuffle. Returns a NEW shuffled array; the
// input array is not mutated. Used by the Listening Mode on the
// song-discovery page to randomise the order of the candidate
// queue without bias and without re-sorting the underlying data.
//
// Math.random() is fine for this use case — we're not generating
// crypto-grade randomness, just an unpredictable play order.
// ──────────────────────────────────────────────────────────────
export function shuffle<T>(input: ReadonlyArray<T>): T[] {
  const arr = input.slice()
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}
