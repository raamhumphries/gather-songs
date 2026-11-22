/**
 * src/lib/edgeCache.ts  (v0.11.136)
 *
 * Decisions for the thin layer in front of the Next.js server
 * (`worker.ts` at the repo root wraps OpenNext's `.open-next/worker.js`).
 *
 * Why (the operator's Cloudflare logs, 2026-11-22): on Workers Free each
 * request gets ~10 ms of CPU. 9,659 error events in 7 days were almost all
 * "Worker exceeded CPU time limit" — bots probing `/wp-admin` / `*.php`
 * (every probe rendered the full "not found" page), the link-preview
 * images (`opengraph-image`, drawn per request), and some real pages.
 *
 * What this decides — pure functions, so they are unit-tested:
 *   1. `isProbePath` — paths that never exist on this site (WordPress /
 *      PHP / dotfiles). Answered with a bare 404 before Next.js starts.
 *   2. `cachePolicy` — GET requests whose answer can be kept for a short
 *      time in Cloudflare's free edge cache (the Workers Cache API):
 *        - link-preview images: 15 minutes (shares retry within seconds;
 *          short, so a song made private stops showing soon — the image
 *          route's own privacy gate still decides what is drawn);
 *        - public pages, ONLY for guests (no Supabase auth cookie), only
 *          full page loads (not Next's in-app navigation requests): 60 s.
 *          A signed-in member always gets a fresh page.
 *   3. `isStorable` — only a 200 of the expected type without Set-Cookie
 *      is kept (the /en pages set the locale cookie, so they are never
 *      kept — harmless, they just aren't sped up).
 */

export type CacheKind = 'og' | 'page'

export interface CachePolicy {
  kind: CacheKind
  /** Seconds the edge keeps the copy. */
  ttl: number
}

export const OG_TTL_SECONDS = 15 * 60
export const PAGE_TTL_SECONDS = 60

/** What a browser is told about a page served from the edge copy. */
export const PAGE_BROWSER_CACHE_CONTROL = 'private, no-cache, no-store, max-age=0, must-revalidate'
/** What a browser / crawler is told about a link-preview image. */
export const OG_BROWSER_CACHE_CONTROL = `public, max-age=${OG_TTL_SECONDS}`

/** Path shapes that exist on no page of this site — WordPress / PHP / dotfile probes. */
const PROBE_PATTERNS: RegExp[] = [
  /\.php\d?(?:$|\/)/i,
  /^\/wp-/i,
  /^\/wordpress(?:\/|$)/i,
  /^\/xmlrpc/i,
  /^\/vendor(?:\/|$)/i,
  /^\/cgi-bin(?:\/|$)/i,
  /^\/\.(?:env|git|svn|hg|aws|ssh|DS_Store)/i,
]

export function isProbePath(pathname: string): boolean {
  const path = stripLocale(pathname)
  return PROBE_PATTERNS.some((re) => re.test(path))
}

/** `/en/songs` → `/songs`; `/en` → `/`. Other paths unchanged. */
function stripLocale(pathname: string): string {
  if (pathname === '/en') return '/'
  return pathname.startsWith('/en/') ? pathname.slice(3) : pathname
}

const OG_PATH = /^\/(?:songs|pro)\/[^/]+\/opengraph-image(?:-[\w-]+)?$/

/** Public pages a guest sees the same way as every other guest. */
const GUEST_PAGES: RegExp[] = [
  /^\/$/,
  /^\/songs$/,
  /^\/songs\/(?!new$)[^/]+$/,
  /^\/pro\/[^/]+$/,
  /^\/(?:net|map|deals|about|tos|contact)$/,
]

/** Supabase's session cookie (`sb-<ref>-auth-token`, also split as `.0`, `.1`). */
const AUTH_COOKIE = /(?:^|;\s*)sb-[^=;]*-auth-token/

/** Headers / params Next.js uses for in-app navigation, prefetch and actions. */
const NEXT_INTERNAL_HEADERS = ['rsc', 'next-router-state-tree', 'next-router-prefetch', 'next-action']

export interface RequestLike {
  method: string
  url: string
  headers: { get(name: string): string | null }
}

export function hasAuthCookie(cookieHeader: string | null): boolean {
  return !!cookieHeader && AUTH_COOKIE.test(cookieHeader)
}

export function cachePolicy(req: RequestLike): CachePolicy | null {
  if (req.method !== 'GET') return null
  let url: URL
  try {
    url = new URL(req.url)
  } catch {
    return null
  }
  const path = stripLocale(url.pathname)

  if (OG_PATH.test(path)) return { kind: 'og', ttl: OG_TTL_SECONDS }

  if (!GUEST_PAGES.some((re) => re.test(path))) return null
  if (hasAuthCookie(req.headers.get('cookie'))) return null
  if (NEXT_INTERNAL_HEADERS.some((h) => req.headers.get(h) !== null)) return null
  if (url.searchParams.has('_rsc')) return null
  if (!(req.headers.get('accept') ?? '').includes('text/html')) return null
  return { kind: 'page', ttl: PAGE_TTL_SECONDS }
}

export interface ResponseLike {
  status: number
  headers: { get(name: string): string | null }
}

export function isStorable(res: ResponseLike, kind: CacheKind): boolean {
  if (res.status !== 200) return false
  if (res.headers.get('set-cookie')) return false
  const type = res.headers.get('content-type') ?? ''
  return kind === 'og' ? type.startsWith('image/') : type.startsWith('text/html')
}

/** The cache key: the URL alone, as a plain GET (headers never split it). */
export function cacheKeyUrl(requestUrl: string): string {
  const url = new URL(requestUrl)
  url.hash = ''
  return url.toString()
}
