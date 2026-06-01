import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDuration(seconds: number | null): string {
  if (!seconds) return '--:--'
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatRelativeDate(dateString: string): string {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
  const diffMinutes = Math.floor(diffMs / (1000 * 60))

  if (diffMinutes < 1) return 'עכשיו'
  if (diffMinutes < 60) return `לפני ${diffMinutes} דקות`
  if (diffHours < 24) return `לפני ${diffHours} שעות`
  if (diffDays === 1) return 'אתמול'
  if (diffDays < 7) return `לפני ${diffDays} ימים`
  if (diffDays < 30) return `לפני ${Math.floor(diffDays / 7)} שבועות`
  if (diffDays < 365) return `לפני ${Math.floor(diffDays / 30)} חודשים`
  return `לפני ${Math.floor(diffDays / 365)} שנים`
}

// ──────────────────────────────────────────────────────────────
// Absolute date helpers (Israeli convention: DD/MM/YYYY)
//
// Used for the visible, system-generated UPLOAD DATE on song pages —
// the relative "לפני 3 ימים" form is friendly but ambiguous about
// the actual day, and the upload date is part of the song's
// copyright-proof record so it deserves a precise rendering too.
// Both helpers use `he-IL` locale + the Asia/Jerusalem timezone so
// the date a user sees matches the date in the Israeli civil sense
// regardless of where the browser is.
// ──────────────────────────────────────────────────────────────

export function formatAbsoluteDateIL(dateString: string): string {
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('he-IL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'Asia/Jerusalem',
  }).format(date)
}

export function formatAbsoluteDateTimeIL(dateString: string): string {
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('he-IL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jerusalem',
  }).format(date)
}

export function getYouTubeEmbedUrl(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
  ]
  for (const pattern of patterns) {
    const match = url.match(pattern)
    if (match) return `https://www.youtube.com/embed/${match[1]}`
  }
  return null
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
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/|music\.youtube\.com\/watch\?v=)([^&\n?#\s]+)/i,
  ]
  for (const pattern of patterns) {
    const match = url.match(pattern)
    if (match) return match[1]
  }
  return null
}

export function getSpotifyEmbedUrl(url: string): string | null {
  const match = url.match(/spotify\.com\/(track|album|playlist)\/([a-zA-Z0-9]+)/)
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
  const match = url.match(/spotify\.com\/(track|album|playlist)\/([a-zA-Z0-9]+)/)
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
