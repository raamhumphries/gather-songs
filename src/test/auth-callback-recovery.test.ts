/**
 * src/test/auth-callback-recovery.test.ts  (v0.11.144 — §0.11.144-A/B)
 *
 * GET /auth/callback: where a code goes after it is exchanged.
 *
 * The route serves three email flows at one address — sign-up
 * confirmation, Google, and password recovery — and only the last one
 * must not land on `next`. A recovery link is the reader's proof of
 * identity, not a sign-in: sending them to `/dash` leaves them holding
 * the password they could not remember, which is exactly what
 * "שכחתי סיסמה" did until v0.11.144.
 *
 * The recovery marker is `redirectType`, which auth-js returns from
 * `exchangeCodeForSession` at runtime but leaves out of the published
 * `AuthTokenResponse` type — so the absent-field case is locked here
 * too: a future version that drops it must degrade to the old
 * behaviour, not throw.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  exchange: vi.fn(),
  localeCookie: { value: undefined as string | undefined },
  resetCookie: { value: undefined as string | undefined },
}))

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({ auth: { exchangeCodeForSession: mocks.exchange } }),
}))

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value =
        name === 'gather_locale' ? mocks.localeCookie.value
        : name === 'gather_pwreset' ? mocks.resetCookie.value
        : undefined
      return value ? { name, value } : undefined
    },
    getAll: () => [],
    set: () => undefined,
  }),
}))

import { GET } from '@/app/auth/callback/route'

const ORIGIN = 'https://gather-songs.com'

/** The route only ever reads the url, so a bare Request is enough. */
const call = (query: string) => GET(new Request(`${ORIGIN}/auth/callback${query}`))

const session = { access_token: 'a', user: { id: 'u1' } }

beforeEach(() => {
  mocks.exchange.mockReset()
  mocks.localeCookie.value = undefined
  mocks.resetCookie.value = undefined
})

describe('a password-recovery code', () => {
  it('goes to the new-password page, not to /dash', async () => {
    mocks.exchange.mockResolvedValue({ data: { session, redirectType: 'recovery' }, error: null })
    const res = await call('?code=abc')
    expect(res.headers.get('location')).toBe(`${ORIGIN}/auth/reset-password`)
  })

  it('keeps the reader\'s language', async () => {
    mocks.exchange.mockResolvedValue({ data: { session, redirectType: 'recovery' }, error: null })
    mocks.localeCookie.value = 'en'
    const res = await call('?code=abc')
    expect(res.headers.get('location')).toBe(`${ORIGIN}/en/auth/reset-password`)
  })

  // Nothing in the app puts `next` on a recovery link any more
  // (§0.11.144-A — Supabase rejects a `redirect_to` carrying a query
  // string), but the address is public and the parameter must not be a
  // way to skip the new-password step.
  it('ignores a `next` that came along for the ride', async () => {
    mocks.exchange.mockResolvedValue({ data: { session, redirectType: 'recovery' }, error: null })
    const res = await call(`?code=abc&next=${encodeURIComponent('/dash')}`)
    expect(res.headers.get('location')).toBe(`${ORIGIN}/auth/reset-password`)
  })
})

// §0.11.146-A. `redirectType` is returned by auth-js at runtime and
// absent from its published types, so it is not a thing to depend on
// alone — v0.11.144 did, and the reader still ended up signed in with
// nothing to type a password into. The cookie is the second signal:
// set in the browser that submitted the form, which is necessarily this
// one, since PKCE already keeps its code verifier beside it.
describe('the cookie this browser left when it asked for the email', () => {
  it('is enough on its own, with no redirectType', async () => {
    mocks.exchange.mockResolvedValue({ data: { session }, error: null })
    mocks.resetCookie.value = '1'
    const res = await call('?code=abc')
    expect(res.headers.get('location')).toBe(`${ORIGIN}/auth/reset-password`)
  })

  it('is cleared on the way, so the next sign-in is not diverted', async () => {
    mocks.exchange.mockResolvedValue({ data: { session }, error: null })
    mocks.resetCookie.value = '1'
    const res = await call('?code=abc')
    const spent = res.cookies.get('gather_pwreset')
    expect(spent?.value).toBe('')
    expect(spent?.maxAge).toBe(0)
  })

  it('any other value is not a mark', async () => {
    mocks.exchange.mockResolvedValue({ data: { session }, error: null })
    mocks.resetCookie.value = 'yes'
    const res = await call('?code=abc')
    expect(res.headers.get('location')).toBe(`${ORIGIN}/dash`)
  })
})

describe('every other code', () => {
  it('sign-up confirmation and OAuth still land on /dash', async () => {
    mocks.exchange.mockResolvedValue({ data: { session, redirectType: null }, error: null })
    const res = await call('?code=abc')
    expect(res.headers.get('location')).toBe(`${ORIGIN}/dash`)
  })

  it('an explicit `next` is still honoured, with the locale prefix', async () => {
    mocks.exchange.mockResolvedValue({ data: { session, redirectType: null }, error: null })
    mocks.localeCookie.value = 'en'
    const res = await call(`?code=abc&next=${encodeURIComponent('/songs/new')}`)
    expect(res.headers.get('location')).toBe(`${ORIGIN}/en/songs/new`)
  })

  it('no `redirectType` at all → the pre-v0.11.144 destination, no throw', async () => {
    mocks.exchange.mockResolvedValue({ data: { session }, error: null })
    const res = await call('?code=abc')
    expect(res.headers.get('location')).toBe(`${ORIGIN}/dash`)
  })

  it('a failed exchange still reopens the dialog with the reason', async () => {
    mocks.exchange.mockResolvedValue({ data: { session: null }, error: new Error('code verifier should be non-empty') })
    const res = await call('?code=abc')
    const location = new URL(res.headers.get('location')!)
    expect(location.pathname).toBe('/')
    expect(location.searchParams.get('error')).toBe('exchange')
    expect(location.searchParams.get('reason')).toBe('code verifier should be non-empty')
  })
})
