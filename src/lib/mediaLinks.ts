import { normalizeSunoEmbedInput } from '@/lib/utils'

/**
 * src/lib/mediaLinks.ts  (v0.11.95)
 *
 * "Will this link actually play?" — the one check behind every form
 * that takes a YouTube / Spotify / Suno link (upload, edit song, song
 * versions). The operator asked that links which won't play can't be
 * saved, and that the user is told what to do instead.
 *
 * Each check returns either `{ ok: true, url }` — `url` is the
 * canonical link to store (null for an empty field) — or
 * `{ ok: false, problem }`, where `problem` maps to the translated
 * message `links.<problem>` that says how to get a link that plays.
 *
 * What "plays" means is what our players understand:
 *   - YouTube: one video id (watch?v=, youtu.be, shorts, live, embed,
 *     music.youtube) → stored as https://www.youtube.com/watch?v=<id>.
 *     Whether the owner allows embedding is a separate server check
 *     (`/api/media-check`, see `useYouTubeEmbedCheck`).
 *   - Spotify: track / album / playlist on open.spotify.com (also the
 *     `/intl-he/` form) → https://open.spotify.com/<type>/<id>.
 *     Short links (spotify.link) can't be resolved in the browser.
 *   - Suno: the player needs the song's UUID. Page URLs (also with a
 *     slug before the id) and embed URLs carry it; share short links
 *     (suno.com/s/…) don't.
 */

export type MediaLinkProblem =
  | 'not_a_link'
  | 'wrong_site'
  | 'youtube_playlist'
  | 'youtube_no_video'
  | 'spotify_short'
  | 'spotify_not_playable'
  | 'suno_short'
  | 'suno_no_song'

export type MediaLinkResult = { ok: true; url: string | null } | { ok: false; problem: MediaLinkProblem }

const OK_EMPTY: MediaLinkResult = { ok: true, url: null }
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i
const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/

/** Parse a pasted link; a bare "youtu.be/…" gets https:// added. */
export function parseLink(input: string): URL | null {
  let raw = input.trim()
  if (!raw) return null
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw) && /^[\w-]+(\.[\w-]+)+\//.test(raw)) raw = `https://${raw}`
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null
  } catch {
    return null
  }
}

const bareHost = (url: URL) => url.hostname.toLowerCase().replace(/^(www|m)\./, '')

// ─── YouTube ──────────────────────────────────────────────────

const YT_HOSTS = new Set(['youtube.com', 'music.youtube.com', 'youtube-nocookie.com', 'youtu.be'])

/** The 11-char video id in a YouTube URL, or null. */
export function youTubeIdFromUrl(url: URL): string | null {
  const host = bareHost(url)
  if (!YT_HOSTS.has(host)) return null
  const parts = url.pathname.split('/').filter(Boolean)
  let id: string | null = null
  if (host === 'youtu.be') id = parts[0] ?? null
  else if (parts[0] === 'watch') id = url.searchParams.get('v')
  else if (['shorts', 'embed', 'live', 'v', 'e'].includes(parts[0])) id = parts[1] ?? null
  return id && YT_ID_RE.test(id) ? id : null
}

export function checkYouTubeLink(input: string): MediaLinkResult {
  if (!input.trim()) return OK_EMPTY
  const url = parseLink(input)
  if (!url) return { ok: false, problem: 'not_a_link' }
  if (!YT_HOSTS.has(bareHost(url))) return { ok: false, problem: 'wrong_site' }
  const id = youTubeIdFromUrl(url)
  if (id) return { ok: true, url: `https://www.youtube.com/watch?v=${id}` }
  if (url.searchParams.get('list')) return { ok: false, problem: 'youtube_playlist' }
  return { ok: false, problem: 'youtube_no_video' }
}

// ─── Spotify ──────────────────────────────────────────────────

const SPOTIFY_PLAYABLE = new Set(['track', 'album', 'playlist'])

export function checkSpotifyLink(input: string): MediaLinkResult {
  if (!input.trim()) return OK_EMPTY
  const url = parseLink(input)
  if (!url) return { ok: false, problem: 'not_a_link' }
  const host = bareHost(url)
  if (host === 'spotify.link' || host === 'spoti.fi') return { ok: false, problem: 'spotify_short' }
  if (host !== 'open.spotify.com' && host !== 'play.spotify.com') return { ok: false, problem: 'wrong_site' }
  const parts = url.pathname.split('/').filter((p) => p && !/^intl-/i.test(p))
  const [type, id] = parts
  if (type && SPOTIFY_PLAYABLE.has(type) && id && /^[A-Za-z0-9]+$/.test(id)) {
    return { ok: true, url: `https://open.spotify.com/${type}/${id}` }
  }
  return { ok: false, problem: 'spotify_not_playable' }
}

// ─── Suno ─────────────────────────────────────────────────────

const SUNO_HOSTS = new Set(['suno.com', 'suno.ai', 'app.suno.ai'])

/** Problem for a Suno URL that carries no song id. */
function sunoMissingId(url: URL): MediaLinkProblem {
  return url.pathname.split('/').filter(Boolean)[0] === 's' ? 'suno_short' : 'suno_no_song'
}

/**
 * Check the two Suno fields together. The page link is only a link
 * (any Suno URL works there); the PLAYER needs a song id, taken from
 * the embed field — or, when that is empty, from the page link. The
 * returned `embed.url` is what to store as `suno_embed_url`, derived
 * from the page link when the embed field was left empty.
 */
export function checkSunoLinks(pageInput: string, embedInput: string): { page: MediaLinkResult; embed: MediaLinkResult } {
  let page: MediaLinkResult = OK_EMPTY
  let pageUrl: URL | null = null
  if (pageInput.trim()) {
    pageUrl = parseLink(pageInput)
    if (!pageUrl) page = { ok: false, problem: 'not_a_link' }
    else if (!SUNO_HOSTS.has(bareHost(pageUrl))) page = { ok: false, problem: 'wrong_site' }
    else page = { ok: true, url: pageUrl.toString() }
  }

  const embedRaw = normalizeSunoEmbedInput(embedInput)
  if (embedRaw) {
    const embedUrl = parseLink(embedRaw)
    if (!embedUrl) return { page, embed: { ok: false, problem: 'not_a_link' } }
    if (!SUNO_HOSTS.has(bareHost(embedUrl))) return { page, embed: { ok: false, problem: 'wrong_site' } }
    const id = embedUrl.toString().match(UUID_RE)?.[0]
    if (!id) return { page, embed: { ok: false, problem: sunoMissingId(embedUrl) } }
    const isEmbed = embedUrl.pathname.toLowerCase().startsWith('/embed/')
    return { page, embed: { ok: true, url: isEmbed ? embedUrl.toString() : `https://suno.com/embed/${id}` } }
  }

  // No embed: the page link must give the player a song id.
  if (page.ok && pageUrl) {
    const id = pageUrl.toString().match(UUID_RE)?.[0]
    if (!id) return { page: { ok: false, problem: sunoMissingId(pageUrl) }, embed: OK_EMPTY }
    return { page, embed: { ok: true, url: `https://suno.com/embed/${id}` } }
  }
  return { page, embed: OK_EMPTY }
}

// ─── All four fields ──────────────────────────────────────────

export interface MediaLinkInputs {
  youtube: string
  spotify: string
  suno: string
  sunoEmbed: string
}

export type MediaLinkField = keyof MediaLinkInputs

export interface MediaLinkChecks {
  results: Record<MediaLinkField, MediaLinkResult>
  /** First field with a problem, or null when every link will play. */
  firstProblem: MediaLinkField | null
  /** The 11-char YouTube id when the YouTube link is valid. */
  youTubeId: string | null
}

export function checkMediaLinks(inputs: MediaLinkInputs): MediaLinkChecks {
  const suno = checkSunoLinks(inputs.suno, inputs.sunoEmbed)
  const results: Record<MediaLinkField, MediaLinkResult> = {
    youtube: checkYouTubeLink(inputs.youtube),
    spotify: checkSpotifyLink(inputs.spotify),
    suno: suno.page,
    sunoEmbed: suno.embed,
  }
  const order: MediaLinkField[] = ['youtube', 'spotify', 'suno', 'sunoEmbed']
  const firstProblem = order.find((k) => !results[k].ok) ?? null
  const yt = results.youtube
  const youTubeId = yt.ok && yt.url ? new URL(yt.url).searchParams.get('v') : null
  return { results, firstProblem, youTubeId }
}

/** The stored value for a field: canonical link, or null. */
export function mediaLinkValue(result: MediaLinkResult): string | null {
  return result.ok ? result.url : null
}

/** Translation key for a problem; `wrong_site` names the field's site. */
export function mediaLinkProblemKey(field: MediaLinkField, problem: MediaLinkProblem): string {
  if (problem === 'wrong_site') return `links.wrong_site_${field === 'sunoEmbed' ? 'suno' : field}`
  return `links.${problem}`
}

// ─── YouTube embedding (server check) ─────────────────────────

/**
 * Can this YouTube video play inside our page? Decided by YouTube's
 * oEmbed endpoint (called from `/api/media-check`, never from the
 * browser): 401 / 403 = the owner disabled embedding or the video is
 * private, 400 / 404 = no such video. Anything else (network errors,
 * 5xx, rate limits) is `unknown`, and the form lets the link through —
 * a check that can't answer must never block a good link.
 */
export type YouTubeEmbedStatus = 'ok' | 'blocked' | 'missing' | 'unknown'

export function youTubeEmbedStatusFromHttp(status: number): YouTubeEmbedStatus {
  if (status >= 200 && status < 300) return 'ok'
  if (status === 401 || status === 403) return 'blocked'
  if (status === 400 || status === 404) return 'missing'
  return 'unknown'
}

export const YOUTUBE_ID_PATTERN = YT_ID_RE
