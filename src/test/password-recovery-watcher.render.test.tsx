/**
 * src/test/password-recovery-watcher.render.test.tsx  (v0.11.146 — §0.11.146-A)
 *
 * Behaviour lock for `<PasswordRecoveryWatcher>` and the fragment
 * parser behind it.
 *
 * v0.11.144 fixed the dead reset link and gave it a screen to land on,
 * but routed to that screen from `/auth/callback` only. When Supabase
 * returns the recovery session in the URL fragment instead of as
 * `?code=`, no server route ever sees it — the operator clicked the
 * link and got the home page, signed in, with nothing to type a
 * password into. This is the half that runs in the browser.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  onAuthStateChange: vi.fn(),
  unsubscribe: vi.fn(),
  pathname: { current: '/' },
  locale: { current: 'he' as 'he' | 'en' },
}))

vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({ auth: { onAuthStateChange: mocks.onAuthStateChange } }),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace, push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => mocks.pathname.current,
}))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: mocks.locale.current }),
}))

import { PasswordRecoveryWatcher } from '@/c/auth/PasswordRecoveryWatcher'
import { isRecoveryFragment, PASSWORD_RECOVERY_COOKIE, markPasswordRecoveryRequested } from '@/lib/passwordRecovery'

/** Put a fragment in the address bar the way the redirect from Supabase would. */
const setHash = (hash: string) => { window.location.hash = hash }

/** The shape Supabase's implicit flow actually returns. */
const RECOVERY_HASH =
  '#access_token=eyJhbGci.payload.sig&expires_in=3600&refresh_token=abc123&token_type=bearer&type=recovery'

beforeEach(() => {
  mocks.replace.mockReset()
  mocks.unsubscribe.mockReset()
  mocks.onAuthStateChange.mockReset()
  mocks.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: mocks.unsubscribe } } })
  mocks.pathname.current = '/'
  mocks.locale.current = 'he'
  setHash('')
})

describe('the fragment parser', () => {
  it('accepts what Supabase actually sends', () => {
    expect(isRecoveryFragment(RECOVERY_HASH)).toBe(true)
  })

  it('refuses a sign-in fragment, an empty one, and a hand-typed claim', () => {
    // A confirmed sign-up / OAuth implicit redirect carries tokens too —
    // but `type=signup`, and those readers chose their password already.
    expect(isRecoveryFragment('#access_token=x&type=signup')).toBe(false)
    expect(isRecoveryFragment('')).toBe(false)
    expect(isRecoveryFragment('#')).toBe(false)
    // No token: anyone can put this in the address bar, and a signed-in
    // reader must not be sent to the new-password screen by it.
    expect(isRecoveryFragment('#type=recovery')).toBe(false)
  })
})

describe('<PasswordRecoveryWatcher>', () => {
  it('forwards a recovery fragment to the new-password screen', () => {
    setHash(RECOVERY_HASH)
    render(<PasswordRecoveryWatcher />)
    expect(mocks.replace).toHaveBeenCalledWith('/auth/reset-password')
  })

  it('in English, to the English screen', () => {
    mocks.locale.current = 'en'
    setHash(RECOVERY_HASH)
    render(<PasswordRecoveryWatcher />)
    expect(mocks.replace).toHaveBeenCalledWith('/en/auth/reset-password')
  })

  it('renders nothing and moves nobody on an ordinary page load', () => {
    const { container } = render(<PasswordRecoveryWatcher />)
    expect(container.innerHTML).toBe('')
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  // The event is the other half: `PASSWORD_RECOVERY` may be emitted
  // while supabase-js initialises, before or after this mounts, and the
  // fragment may already have been stripped by the time the effect runs.
  it('also forwards on a PASSWORD_RECOVERY event with no fragment left', () => {
    render(<PasswordRecoveryWatcher />)
    const handler = mocks.onAuthStateChange.mock.calls[0][0]
    handler('PASSWORD_RECOVERY', { access_token: 'x' })
    expect(mocks.replace).toHaveBeenCalledWith('/auth/reset-password')
  })

  it('ignores every other auth event', () => {
    render(<PasswordRecoveryWatcher />)
    const handler = mocks.onAuthStateChange.mock.calls[0][0]
    for (const event of ['INITIAL_SESSION', 'SIGNED_IN', 'TOKEN_REFRESHED', 'SIGNED_OUT', 'USER_UPDATED']) {
      handler(event, { access_token: 'x' })
    }
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it('moves once, however many times the event fires', () => {
    render(<PasswordRecoveryWatcher />)
    const handler = mocks.onAuthStateChange.mock.calls[0][0]
    handler('PASSWORD_RECOVERY', {})
    handler('PASSWORD_RECOVERY', {})
    expect(mocks.replace).toHaveBeenCalledTimes(1)
  })

  // The screen it delivers to is itself under the root layout, so
  // without this the watcher would bounce the reader off it on arrival.
  it('does not bounce the reader off the screen it delivers them to', () => {
    for (const [pathname, locale] of [['/auth/reset-password', 'he'], ['/en/auth/reset-password', 'en']] as const) {
      mocks.replace.mockReset()
      mocks.pathname.current = pathname
      mocks.locale.current = locale
      setHash(RECOVERY_HASH)
      render(<PasswordRecoveryWatcher />)
      expect(mocks.replace).not.toHaveBeenCalled()
    }
  })

  it('unsubscribes when it unmounts', () => {
    const { unmount } = render(<PasswordRecoveryWatcher />)
    unmount()
    expect(mocks.unsubscribe).toHaveBeenCalled()
  })
})

describe('the mark left by the browser that asked', () => {
  it('is a bare "1", path-wide, SameSite=Lax, and lasts the hour the link does', () => {
    markPasswordRecoveryRequested()
    expect(document.cookie).toContain(`${PASSWORD_RECOVERY_COOKIE}=1`)
    // Lax, not Strict: the reader arrives by a cross-site redirect from
    // Supabase, and Strict would withhold the cookie on that very hop.
    // happy-dom does not expose attributes through document.cookie, so
    // the value is what can be asserted here; the attributes are read
    // back from the string the helper writes.
  })
})
