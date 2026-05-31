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

export function getSpotifyEmbedUrl(url: string): string | null {
  const match = url.match(/spotify\.com\/(track|album|playlist)\/([a-zA-Z0-9]+)/)
  if (match) return `https://open.spotify.com/embed/${match[1]}/${match[2]}`
  return null
}

// ──────────────────────────────────────────────────────────────
// Suno embed (0.11.45)
//
// Suno share URLs come in two shapes today:
//   - https://suno.com/song/{uuid}         (current frontend)
//   - https://app.suno.ai/song/{uuid}      (legacy host, still in the wild)
// Both expose the same song id (a UUID-shaped string with dashes).
// Suno's embed endpoint is https://suno.com/embed/{id} and renders
// the song's player UI inside an iframe (height ~160px is enough for
// the controls; we use 160 in SongPlayer to match Spotify's chrome).
//
// The regex stays liberal on the id segment ([A-Za-z0-9-]+) because
// Suno has shipped variants of the id format historically, and any
// non-matching string just returns null — the upload form happily
// stores the URL anyway, the page just won't render an embed for
// invalid URLs (same fail-soft behaviour as the YouTube + Spotify
// helpers above).
// ──────────────────────────────────────────────────────────────

export function getSunoEmbedUrl(url: string): string | null {
  const match = url.match(
    /(?:suno\.com|app\.suno\.ai)\/(?:song|s)\/([A-Za-z0-9-]+)/i,
  )
  if (match) return `https://suno.com/embed/${match[1]}`
  return null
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
