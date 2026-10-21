// @vitest-environment node
/**
 * src/test/locale-rewrite.test.ts  (v0.11.113 — §0.11.113-A)
 *
 * On Cloudflare (OpenNext) the middleware runs twice for an `/en/...`
 * request: on `/en/about`, then again on the rewritten `/about`. The
 * second run used to reset the locale to Hebrew, so English pages
 * rendered in Hebrew in production. These tests run the real middleware
 * the same way: once on the English URL, then again on the rewritten
 * path with the request headers the first run forwarded.
 */
import { describe, it, expect, vi } from 'vitest'
import { NextRequest } from 'next/server'

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: null } }) } }),
}))

import { middleware } from '@/middleware'
import { carriedLocale, splitLocalePrefix, REWRITE_MARK_HEADER } from '@/lib/localeRewrite'

const CODES = ['he', 'en']
const req = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(new URL(path, 'https://gather-songs.com'), { headers })

/** The request headers a rewrite forwards (Next's `x-middleware-request-*`). */
function forwardedHeaders(res: Response): Record<string, string> {
  const out: Record<string, string> = {}
  res.headers.forEach((v, k) => { if (k.startsWith('x-middleware-request-')) out[k.slice('x-middleware-request-'.length)] = v })
  return out
}

describe('splitLocalePrefix / carriedLocale', () => {
  it('splits only known prefixes', () => {
    expect(splitLocalePrefix('/en/about', CODES)).toEqual({ locale: 'en', rest: '/about' })
    expect(splitLocalePrefix('/en', CODES)).toEqual({ locale: 'en', rest: '/' })
    expect(splitLocalePrefix('/english', CODES)).toBeNull()
    expect(splitLocalePrefix('/fr/about', CODES)).toBeNull()
  })
  it('carries English only to the exact rewritten path', () => {
    expect(carriedLocale('/en/about', '/about', CODES, 'he')).toEqual({ locale: 'en', visiblePath: '/en/about' })
    expect(carriedLocale('/en/about', '/songs', CODES, 'he')).toBeNull()
    expect(carriedLocale('/he/about', '/about', CODES, 'he')).toBeNull()
    expect(carriedLocale(null, '/about', CODES, 'he')).toBeNull()
    expect(carriedLocale('nonsense', '/about', CODES, 'he')).toBeNull()
  })
})

describe('middleware, run twice like on Cloudflare', () => {
  it('/en/about stays English on the second run', async () => {
    const first = await middleware(req('/en/about'))
    expect(first.headers.get('x-middleware-rewrite')).toContain('/about')
    expect(first.headers.get('x-gather-locale')).toBe('en')
    const fwd = forwardedHeaders(first)
    expect(fwd).toMatchObject({ 'x-gather-locale': 'en', 'x-gather-pathname': '/en/about', [REWRITE_MARK_HEADER]: '/en/about' })

    const second = await middleware(req('/about', fwd))
    expect(second.headers.get('x-gather-locale')).toBe('en')
    expect(second.headers.get('x-gather-pathname')).toBe('/en/about')
    expect(second.headers.get('set-cookie')).toContain('gather_locale=en')
  })

  it('a plain Hebrew page is still Hebrew', async () => {
    const res = await middleware(req('/about'))
    expect(res.headers.get('x-gather-locale')).toBe('he')
    expect(res.headers.get('x-gather-pathname')).toBe('/about')
  })

  it('a marker for another path does not switch the language', async () => {
    const res = await middleware(req('/songs', { [REWRITE_MARK_HEADER]: '/en/about' }))
    expect(res.headers.get('x-gather-locale')).toBe('he')
  })

  it('/he/... still redirects to the un-prefixed path', async () => {
    const res = await middleware(req('/he/about'))
    expect(res.status).toBe(308)
    expect(res.headers.get('location')).toBe('https://gather-songs.com/about')
  })
})
