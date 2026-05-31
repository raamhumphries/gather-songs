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
// Suno helpers (0.11.45 → revised 0.11.47)
//
// Suno share URLs come in several shapes:
//   - https://suno.com/song/{uuid}         (current frontend)
//   - https://app.suno.ai/song/{uuid}      (legacy host, still in the wild)
//   - https://suno.com/s/{uuid}            (short form some Suno UIs emit)
//   - https://suno.com/embed/{uuid}        (the embed page itself —
//                                           accepted if a user pastes it)
// All four expose the same song id (a UUID-shaped string with dashes).
//
// HISTORY — why we changed approach in 0.11.47:
//   0.11.45 introduced `getSunoEmbedUrl()` returning `https://suno.com/
//   embed/{id}` and `SongPlayer.tsx` rendered that URL inside an
//   <iframe>. In practice Suno's embed page is not engineered for
//   third-party iframe embedding — it relies on third-party cookies
//   and on response headers that browsers (Chrome / Safari with strict
//   third-party cookie policies, plus Suno's X-Frame-Options / CSP
//   frame-ancestors) interpret as "do not allow this page to be framed
//   off-origin". Symptom for the song-owner: the iframe slot above
//   "על השיר" was completely blank. There was no way to listen to the
//   song. Reported as 0.11.46 → 0.11.47 hotfix.
//
// CURRENT APPROACH (0.11.47):
//   Suno's CDN serves the underlying MP3 of every published song at a
//   fully predictable, public URL:
//
//     https://cdn1.suno.ai/{song_id}.mp3
//
//   This is documented by Suno's own Open Graph meta tags
//   (`<meta property="og:audio" content="https://cdn1.suno.ai/{id}.mp3">`),
//   used by yt-dlp, the suno-api community projects, and the Suno
//   bulk-download tooling. The URL needs no authentication for
//   Suno-public songs — exactly the only kind of song a creator
//   would paste here in the first place.
//
//   So instead of iframe-embedding Suno's broken-by-policy player,
//   we extract the song id and let our own native <audio> element
//   (inside SongPlayer.tsx) stream the CDN MP3 directly. Side-effects:
//   (a) Suno-only songs now play with the same glassmorphic chrome as
//   uploaded MP3s — visually coherent. (b) The native `ended` event
//   fires for real, so a future ListeningMode v2 could include
//   Suno-only songs in the auto-advance queue (left out of v1 in
//   0.11.46 specifically because iframes don't expose `ended`).
//
//   The regex stays liberal on the id segment ([A-Za-z0-9-]+) because
//   Suno has shipped variants of the id format historically, and any
//   non-matching string just returns null — the upload form happily
//   stores the URL anyway, the page just falls back to "no audio
//   available" for invalid URLs (same fail-soft behaviour as the
//   YouTube + Spotify helpers above).
//
//   `getSunoEmbedUrl()` is kept (deprecated) for any caller that
//   might still want the iframe URL — it's no longer used anywhere in
//   this project (SongPlayer.tsx switched to `getSunoAudioUrl`), but
//   leaving the export in place avoids breaking external code in case
//   anyone forked or vendored the helper.
// ──────────────────────────────────────────────────────────────

export function getSunoSongId(url: string): string | null {
  const match = url.match(
    /(?:suno\.com|app\.suno\.ai)\/(?:song|s|embed)\/([A-Za-z0-9-]+)/i,
  )
  return match ? match[1] : null
}

export function getSunoAudioUrl(url: string): string | null {
  const id = getSunoSongId(url)
  return id ? `https://cdn1.suno.ai/${id}.mp3` : null
}

/**
 * @deprecated since 0.11.47 — Suno's `/embed/{id}` page is not
 * embeddable as a cross-origin iframe in modern browsers (X-Frame /
 * third-party cookie restrictions). Use `getSunoAudioUrl()` and feed
 * the result into a native <audio> element instead. Kept exported so
 * external code that imports it does not break.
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
