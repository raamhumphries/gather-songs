/**
 * src/test/auth-turnstile.render.test.tsx — the anti-guessing protection
 * in the auth dialog:
 *   - without NEXT_PUBLIC_TURNSTILE_SITE_KEY: no widget, requests unchanged;
 *   - with it: no request until the human check gives a token; the token is
 *     sent to Supabase (login / sign-up / reset / resend) and used once;
 *   - Supabase's rate-limit and captcha errors get a clear message.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { protectionErrorKey } from '@/c/auth/authErrors'

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
  reset: vi.fn(),
  resend: vi.fn(),
  tsRender: vi.fn(),
  tsReset: vi.fn(),
  tsRemove: vi.fn(),
  callback: null as null | ((token: string) => void),
}))

vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    auth: {
      signInWithPassword: mocks.signIn,
      signUp: mocks.signUp,
      resetPasswordForEmail: mocks.reset,
      signInWithOAuth: vi.fn(),
      resend: mocks.resend,
    },
  }),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('focus-trap-react', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import { AuthModal } from '@/c/auth/AuthModal'

const form = () => document.querySelector('form')!
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = async () => { await act(async () => { fireEvent.submit(form()) }) }
const flush = async () => { await act(async () => { await Promise.resolve() }) }
const solve = async (token: string) => { await act(async () => { mocks.callback!(token) }) }

beforeEach(() => {
  for (const m of [mocks.signIn, mocks.signUp, mocks.reset, mocks.resend, mocks.tsRender, mocks.tsReset, mocks.tsRemove]) m.mockReset()
  mocks.signIn.mockResolvedValue({ error: null })
  mocks.reset.mockResolvedValue({ error: null })
  mocks.resend.mockResolvedValue({ error: null })
  mocks.callback = null
  mocks.tsRender.mockImplementation((_el: HTMLElement, opts: { callback: (t: string) => void }) => {
    mocks.callback = opts.callback
    return 'w1'
  })
  window.turnstile = { render: mocks.tsRender, reset: mocks.tsReset, remove: mocks.tsRemove }
})
afterEach(() => {
  vi.unstubAllEnvs()
  delete window.turnstile
})

describe('without a site key (not configured)', () => {
  it('shows no widget and signs in exactly as before', async () => {
    vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', '')
    render(<AuthModal onClose={vi.fn()} />)
    expect(screen.queryByTestId('turnstile')).toBeNull()
    type('auth.email', 'a@b.co')
    type('auth.password', 'secret1')
    await submit()
    expect(mocks.signIn).toHaveBeenCalledWith({ email: 'a@b.co', password: 'secret1' })
  })
})

describe('with a site key', () => {
  beforeEach(() => { vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'site-key') })

  it('renders the widget with the key, in Hebrew', async () => {
    render(<AuthModal onClose={vi.fn()} />)
    await flush()
    expect(screen.getByTestId('turnstile')).toBeTruthy()
    expect(mocks.tsRender.mock.calls[0][1]).toMatchObject({ sitekey: 'site-key', language: 'he' })
  })

  it('sends nothing before the check is done', async () => {
    render(<AuthModal onClose={vi.fn()} />)
    await flush()
    type('auth.email', 'a@b.co')
    type('auth.password', 'secret1')
    await submit()
    expect(mocks.signIn).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe('auth.error_captcha_required')
  })

  it('login: sends the token once, then asks for a new one', async () => {
    mocks.signIn.mockResolvedValue({ error: { message: 'Invalid login credentials' } })
    render(<AuthModal onClose={vi.fn()} />)
    await flush()
    await solve('tok-1')
    type('auth.email', 'a@b.co')
    type('auth.password', 'wrong')
    await submit()
    expect(mocks.signIn).toHaveBeenCalledWith({ email: 'a@b.co', password: 'wrong', options: { captchaToken: 'tok-1' } })
    expect(mocks.tsReset).toHaveBeenCalledWith('w1')
    // The used token is gone — a second try needs a new check.
    await submit()
    expect(mocks.signIn).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alert').textContent).toBe('auth.error_captcha_required')
  })

  it('too many attempts → a clear message', async () => {
    mocks.signIn.mockResolvedValue({ error: { message: 'Request rate limit reached', status: 429 } })
    render(<AuthModal onClose={vi.fn()} />)
    await flush()
    await solve('tok')
    type('auth.email', 'a@b.co')
    type('auth.password', 'x')
    await submit()
    expect(screen.getByRole('alert').textContent).toBe('auth.error_rate_limit')
  })

  it('sign-up and the resend button both carry a token', async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null })
    render(<AuthModal onClose={vi.fn()} initialMode="register" />)
    await flush()
    await solve('tok-a')
    type('auth.display_name', 'Dana')
    type('auth.email', 'a@b.co')
    type('auth.password', 'secret1')
    await submit()
    expect(mocks.signUp.mock.calls[0][0].options.captchaToken).toBe('tok-a')
    // The widget stays for the resend button.
    expect(screen.getByTestId('turnstile')).toBeTruthy()
    await solve('tok-b')
    await act(async () => { fireEvent.click(screen.getByText('auth.resend_email_button')) })
    expect(mocks.resend.mock.calls[0][0].options.captchaToken).toBe('tok-b')
  })

  it('forgot password carries the token', async () => {
    render(<AuthModal onClose={vi.fn()} />)
    await flush()
    fireEvent.click(screen.getByText('auth.forgot_password'))
    await solve('tok-r')
    type('auth.email', 'a@b.co')
    await submit()
    expect(mocks.reset.mock.calls[0][1].captchaToken).toBe('tok-r')
  })
})

describe('protectionErrorKey', () => {
  it('maps rate limits and captcha failures, nothing else', () => {
    expect(protectionErrorKey({ status: 429, message: '' })).toBe('auth.error_rate_limit')
    expect(protectionErrorKey({ code: 'over_request_rate_limit' })).toBe('auth.error_rate_limit')
    expect(protectionErrorKey({ code: 'captcha_failed' })).toBe('auth.error_captcha_failed')
    expect(protectionErrorKey({ message: 'captcha protection: request disallowed' })).toBe('auth.error_captcha_failed')
    expect(protectionErrorKey({ message: 'Invalid login credentials', status: 400 })).toBeNull()
    expect(protectionErrorKey(null)).toBeNull()
  })
})
