/**
 * src/test/edge-cache.test.ts  (v0.11.136)
 *
 * The decisions of the layer in front of Next.js (`worker.ts`, logic in
 * `src/lib/edgeCache.ts`). What must never happen: a signed-in member
 * served a cached page, a real route answered as a "probe", an in-app
 * navigation request answered with a full HTML page, or a response that
 * sets a cookie being kept.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  OG_TTL_SECONDS,
  PAGE_TTL_SECONDS,
  cacheKeyUrl,
  cachePolicy,
  hasAuthCookie,
  isProbePath,
  isStorable,
} from '@/lib/edgeCache'

const BASE = 'https://gather-songs.com'
const HTML = 'text/html,application/xhtml+xml'

function req(pathAndQuery: string, headers: Record<string, string> = {}, method = 'GET') {
  const h = new Map(Object.entries({ accept: HTML, ...headers }).map(([k, v]) => [k.toLowerCase(), v]))
  return { method, url: BASE + pathAndQuery, headers: { get: (n: string) => h.get(n.toLowerCase()) ?? null } }
}
const res = (status: number, headers: Record<string, string>) => ({
  status,
  headers: { get: (n: string) => headers[n.toLowerCase()] ?? null },
})

describe('isProbePath', () => {
  it.each([
    '/wp-admin/css/index.php', '/wp-includes/js/crop', '/wp-content/themes', '/xmrlpc.php', '/o.php',
    '/xmlrpc.php', '/vendor', '/vendor/phpunit/x', '/.env', '/.git/config', '/en/wp-login.php',
    '/cgi-bin/luci', '/wordpress/', '/index.php7',
  ])('%s is a probe', (p) => expect(isProbePath(p)).toBe(true))

  it.each([
    '/', '/songs', '/songs/abc', '/pro/raam', '/pro/wp-fan', '/map', '/en/songs', '/sitemap.xml',
    '/robots.txt', '/og-default.png', '/_next/static/chunks/a.js', '/songs/abc/opengraph-image',
    '/write', '/vendors-list', '/songs/php-song',
  ])('%s is a real path', (p) => expect(isProbePath(p)).toBe(false))
})

describe('cachePolicy', () => {
  it('link-preview images: 15 minutes, cookies or not', () => {
    for (const p of ['/songs/abc/opengraph-image', '/pro/raam/opengraph-image?da77=', '/en/songs/x/opengraph-image']) {
      expect(cachePolicy(req(p, { accept: 'image/*' }))).toEqual({ kind: 'og', ttl: OG_TTL_SECONDS })
    }
    expect(cachePolicy(req('/songs/abc/opengraph-image', { cookie: 'sb-ref-auth-token=x' }))?.kind).toBe('og')
  })

  it('public pages for guests: 60 seconds', () => {
    for (const p of ['/', '/songs', '/songs?genre=pop', '/songs/abc', '/pro/raam', '/net', '/map', '/deals', '/about', '/tos', '/contact', '/en/songs']) {
      expect(cachePolicy(req(p))).toEqual({ kind: 'page', ttl: PAGE_TTL_SECONDS })
    }
  })

  it('a signed-in member is never served from the cache (also split cookies)', () => {
    expect(cachePolicy(req('/songs', { cookie: 'gather_locale=he; sb-abcd-auth-token=base64-xyz' }))).toBeNull()
    expect(cachePolicy(req('/', { cookie: 'sb-abcd-auth-token.0=a; sb-abcd-auth-token.1=b' }))).toBeNull()
    expect(cachePolicy(req('/', { cookie: 'gather_locale=en' }))?.kind).toBe('page')
  })

  it('Next.js navigation, prefetch and actions are never cached', () => {
    expect(cachePolicy(req('/songs', { rsc: '1' }))).toBeNull()
    expect(cachePolicy(req('/songs', { 'next-router-prefetch': '1' }))).toBeNull()
    expect(cachePolicy(req('/songs', { 'next-router-state-tree': '%5B%5D' }))).toBeNull()
    expect(cachePolicy(req('/songs', { 'next-action': 'abc' }))).toBeNull()
    expect(cachePolicy(req('/songs?_rsc=1x2'))).toBeNull()
    expect(cachePolicy(req('/songs', { accept: '*/*' }))).toBeNull()
  })

  it('private and owner pages, other methods, broken URLs → no cache', () => {
    for (const p of ['/dash', '/mine', '/inbox', '/favs', '/sugg', '/write', '/search', '/songs/new', '/songs/abc/edit', '/songs/abc/versions', '/pro/raam/edit', '/api/media-check', '/auth/callback']) {
      expect(cachePolicy(req(p))).toBeNull()
    }
    expect(cachePolicy(req('/songs', {}, 'POST'))).toBeNull()
    expect(cachePolicy({ method: 'GET', url: 'not a url', headers: { get: () => null } })).toBeNull()
  })
})

describe('isStorable', () => {
  it('only a 200 of the right type without Set-Cookie', () => {
    expect(isStorable(res(200, { 'content-type': 'text/html; charset=utf-8' }), 'page')).toBe(true)
    expect(isStorable(res(200, { 'content-type': 'image/png' }), 'og')).toBe(true)
    expect(isStorable(res(404, { 'content-type': 'text/html' }), 'page')).toBe(false)
    expect(isStorable(res(307, { 'content-type': 'text/html' }), 'page')).toBe(false)
    expect(isStorable(res(200, { 'content-type': 'text/html', 'set-cookie': 'gather_locale=en' }), 'page')).toBe(false)
    expect(isStorable(res(200, { 'content-type': 'text/x-component' }), 'page')).toBe(false)
    expect(isStorable(res(200, { 'content-type': 'text/html' }), 'og')).toBe(false)
  })
})

describe('helpers', () => {
  it('hasAuthCookie', () => {
    expect(hasAuthCookie(null)).toBe(false)
    expect(hasAuthCookie('a=1; sb-x-auth-token-code-verifier=v')).toBe(true)
    expect(hasAuthCookie('notsb-x-auth-token=1')).toBe(false)
  })
  it('cacheKeyUrl keeps the query, drops the hash', () => {
    expect(cacheKeyUrl(`${BASE}/songs?genre=pop#top`)).toBe(`${BASE}/songs?genre=pop`)
  })
})

describe('wiring', () => {
  const root = path.resolve(__dirname, '../..')
  it('wrangler runs worker.ts, which wraps the OpenNext worker', () => {
    const wrangler = readFileSync(path.join(root, 'wrangler.jsonc'), 'utf8')
    expect(wrangler).toMatch(/"main":\s*"worker\.ts"/)
    const worker = readFileSync(path.join(root, 'worker.ts'), 'utf8')
    expect(worker).toContain("from './.open-next/worker.js'")
    expect(worker).toContain('return next.fetch(request, env, ctx)')
  })
  it('middleware skips the auth refresh only without a session cookie', () => {
    const mw = readFileSync(path.join(root, 'src/middleware.ts'), 'utf8')
    expect(mw).toContain("if (hasAuthCookie(request.headers.get('cookie')))")
    expect(mw).toContain('await supabase.auth.getUser()')
  })
})
