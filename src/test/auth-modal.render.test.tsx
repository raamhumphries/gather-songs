/**
 * src/test/auth-modal.render.test.tsx  (v0.11.104 — C-12 behaviour lock)
 *
 * Written BEFORE splitting `src/c/auth/AuthModal.tsx` (621 lines) and
 * run unchanged after. The sign-in / sign-up / forgot-password dialog:
 *   - login: signInWithPassword, then returnTo (only safe "/…" paths) or
 *     refresh, and close; Supabase error messages mapped to ours;
 *   - register: display name required; with a session → in; without →
 *     "check your email" + the resend recovery block;
 *   - forgot: resetPasswordForEmail with a bare `/auth/callback`
 *     (v0.11.144 — a query string there is rejected by Supabase's
 *     redirect allow list, which is what broke the reset link);
 *   - Google: signInWithOAuth; tabs reset messages; initial error / info;
 *     aria-label override; show / hide password; Escape / backdrop /
 *     close; background scroll locked while open.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
  reset: vi.fn(),
  oauth: vi.fn(),
  resend: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  locale: { current: 'he' as 'he' | 'en' },
}))

vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    auth: {
      signInWithPassword: mocks.signIn,
      signUp: mocks.signUp,
      resetPasswordForEmail: mocks.reset,
      signInWithOAuth: mocks.oauth,
      resend: mocks.resend,
    },
  }),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('focus-trap-react', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: mocks.locale.current }),
}))

import { AuthModal } from '@/c/auth/AuthModal'

function open(props: Partial<React.ComponentProps<typeof AuthModal>> = {}) {
  const onClose = vi.fn()
  const view = render(<AuthModal onClose={onClose} {...props} />)
  return { ...view, onClose }
}

const form = () => document.querySelector('form')!
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = async () => { await act(async () => { fireEvent.submit(form()) }) }

beforeEach(() => {
  for (const m of [mocks.signIn, mocks.signUp, mocks.reset, mocks.oauth, mocks.resend, mocks.push, mocks.refresh]) m.mockReset()
  mocks.signIn.mockResolvedValue({ error: null })
  mocks.reset.mockResolvedValue({ error: null })
  mocks.oauth.mockResolvedValue({ error: null })
  mocks.locale.current = 'he'
})

describe('login', () => {
  it('signs in, refreshes and closes', async () => {
    const { onClose } = open()
    expect(screen.getByRole('heading').textContent).toBe('auth.welcome_back')
    type('auth.email', 'a@b.co')
    type('auth.password', 'secret1')
    await submit()
    expect(mocks.signIn).toHaveBeenCalledWith({ email: 'a@b.co', password: 'secret1' })
    expect(mocks.refresh).toHaveBeenCalled()
    expect(mocks.push).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('returnTo: a safe path is followed, "//evil" is not', async () => {
    open({ returnTo: '/songs/new' })
    await submit()
    expect(mocks.push).toHaveBeenCalledWith('/songs/new')
  })

  it('returnTo "//evil.example" falls back to refresh', async () => {
    open({ returnTo: '//evil.example/x' })
    await submit()
    expect(mocks.push).not.toHaveBeenCalled()
    expect(mocks.refresh).toHaveBeenCalled()
  })

  it('maps Supabase errors and keeps the dialog open', async () => {
    mocks.signIn.mockResolvedValueOnce({ error: new Error('Invalid login credentials') })
    const { onClose } = open()
    await submit()
    expect(screen.getByRole('alert').textContent).toBe('auth.error_invalid_credentials')
    expect(screen.getByLabelText('auth.email').getAttribute('aria-invalid')).toBe('true')
    expect(onClose).not.toHaveBeenCalled()
    mocks.signIn.mockResolvedValueOnce({ error: new Error('Something odd') })
    await submit()
    expect(screen.getByRole('alert').textContent).toBe('Something odd')
  })
})

describe('register', () => {
  const toRegister = () => fireEvent.click(screen.getByText('auth.tab_register'))

  it('needs a display name', async () => {
    open()
    toRegister()
    expect(screen.getByRole('heading').textContent).toBe('auth.join_free')
    await submit()
    expect(mocks.signUp).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe('auth.error_display_name_required')
  })

  it('with a session: in, navigate, close', async () => {
    mocks.signUp.mockResolvedValue({ data: { session: {} }, error: null })
    const { onClose } = open({ initialMode: 'register' })
    type('auth.display_name', 'דנה')
    type('auth.email', 'd@x.co')
    type('auth.password', 'secret1')
    await submit()
    expect(mocks.signUp).toHaveBeenCalledWith({
      email: 'd@x.co',
      password: 'secret1',
      options: { data: { display_name: 'דנה' }, emailRedirectTo: `${window.location.origin}/auth/callback` },
    })
    expect(mocks.refresh).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it('without a session: "check your email" + the resend block; submit hidden', async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null })
    const { onClose } = open({ initialMode: 'register' })
    type('auth.display_name', 'דנה')
    await submit()
    expect(screen.getByRole('status').textContent).toBe('auth.success_email_confirm')
    expect(screen.getByText('auth.check_spam_hint')).toBeTruthy()
    expect(screen.queryByText('auth.submit_register')).toBeNull()
    expect(screen.queryByText('auth.google_register')).toBeNull()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('maps "already registered" and "password too short"', async () => {
    mocks.signUp
      .mockResolvedValueOnce({ data: {}, error: new Error('User already registered') })
      .mockResolvedValueOnce({ data: {}, error: new Error('Password should be at least 6 characters') })
    open({ initialMode: 'register' })
    type('auth.display_name', 'דנה')
    await submit()
    expect(screen.getByRole('alert').textContent).toBe('auth.error_user_exists')
    await submit()
    expect(screen.getByRole('alert').textContent).toBe('auth.error_password_short')
  })

  it('shows the terms line', () => {
    open({ initialMode: 'register' })
    expect(screen.getByText('auth.terms_link').closest('a')?.getAttribute('target')).toBe('_blank')
  })

  it('§0.11.104-A: the terms link follows the language (and opens safely)', () => {
    const { unmount } = open({ initialMode: 'register' })
    expect(screen.getByText('auth.terms_link').closest('a')?.getAttribute('href')).toBe('/tos')
    unmount()
    mocks.locale.current = 'en'
    open({ initialMode: 'register' })
    const link = screen.getByText('auth.terms_link').closest('a')!
    expect(link.getAttribute('href')).toBe('/en/tos')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
  })
})

describe('forgot password', () => {
  it('sends the reset email to a bare /auth/callback, then back to login', async () => {
    open()
    fireEvent.click(screen.getByText('auth.forgot_password'))
    expect(screen.getByRole('heading').textContent).toBe('auth.reset_password')
    expect(screen.queryByLabelText('auth.password')).toBeNull()
    type('auth.email', 'a@b.co')
    await submit()
    expect(mocks.reset).toHaveBeenCalledWith('a@b.co', {
      redirectTo: `${window.location.origin}/auth/callback`,
    })
    expect(screen.getByRole('status').textContent).toBe('auth.success_password_reset')
    // §0.11.146-A — the browser that asks is marked, so `/auth/callback`
    // can route it to the new-password screen without depending on
    // `redirectType`, which auth-js returns but does not publish.
    expect(document.cookie).toContain('gather_pwreset=1')
    fireEvent.click(screen.getByText('auth.back_to_login'))
    expect(screen.getByRole('heading').textContent).toBe('auth.welcome_back')
    expect(screen.queryByRole('status')).toBeNull()
  })

  // §0.11.144-A. Supabase matches `redirect_to` against the Redirect
  // URLs allow list over the WHOLE url, query string included, and the
  // allow list holds the bare `…/auth/callback` only. v0.11.75's
  // `?next=/dash` matched nothing, so Supabase fell back to the Site
  // URL and the link in the email died there. The destination (and its
  // locale prefix) is decided in `/auth/callback`, which defaults
  // `next` to `/dash` and re-applies the locale from the cookie — so
  // there is nothing this parameter has to carry. Both languages are
  // checked because v0.11.75 varied the query BY locale.
  it('§0.11.144-A: no query string on redirectTo, in either language', async () => {
    for (const locale of ['he', 'en'] as const) {
      mocks.reset.mockClear()
      mocks.locale.current = locale
      const { unmount } = open()
      fireEvent.click(screen.getByText('auth.forgot_password'))
      type('auth.email', 'a@b.co')
      await submit()
      const sent: string = mocks.reset.mock.calls[0][1].redirectTo
      expect(sent).toBe(`${window.location.origin}/auth/callback`)
      expect(sent).not.toContain('?')
      unmount()
    }
  })
})

describe('Google and the rest', () => {
  it('Google sign-in: buttons stay busy while the browser leaves for Google', async () => {
    open()
    await act(async () => { fireEvent.click(screen.getByText('auth.google_login')) })
    expect(mocks.oauth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo: `${window.location.origin}/auth/callback` } })
    expect((screen.getByText('auth.google_login').closest('button') as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByText('auth.submit_login').closest('button') as HTMLButtonElement).disabled).toBe(true)
  })

  it('Google sign-in error: shown, buttons usable again', async () => {
    mocks.oauth.mockResolvedValueOnce({ error: new Error('popup closed') })
    open()
    await act(async () => { fireEvent.click(screen.getByText('auth.google_login')) })
    expect(screen.getByRole('alert').textContent).toBe('popup closed')
    expect((screen.getByText('auth.google_login').closest('button') as HTMLButtonElement).disabled).toBe(false)
  })

  it('initial error and info; info hides while there is an error; tabs clear the error', () => {
    const { rerender, onClose } = open({ initialInfo: 'register to message' })
    expect(screen.getByRole('status').textContent).toBe('register to message')
    rerender(<AuthModal onClose={onClose} initialInfo="register to message" initialError="oauth failed" />)
    expect(screen.getByRole('alert').textContent).toBe('oauth failed')
    expect(screen.queryByRole('status')).toBeNull()
    fireEvent.click(screen.getByText('auth.tab_register'))
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByRole('status').textContent).toBe('register to message')
  })

  it('aria-label override, else labelled by the heading', () => {
    const { unmount } = open({ initialAriaLabel: 'Sign in — required to upload' })
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Sign in — required to upload')
    expect(screen.getByRole('dialog').hasAttribute('aria-labelledby')).toBe(false)
    unmount()
    open()
    const dialog = screen.getByRole('dialog')
    expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent).toBe('auth.welcome_back')
  })

  it('show / hide password', () => {
    open()
    const input = screen.getByLabelText('auth.password')
    expect(input.getAttribute('type')).toBe('password')
    fireEvent.click(screen.getByLabelText('auth.show_password'))
    expect(input.getAttribute('type')).toBe('text')
    expect(screen.getByLabelText('auth.hide_password').getAttribute('aria-pressed')).toBe('true')
  })

  it('Escape, backdrop and close button close; scroll is locked while open', () => {
    const { onClose, container, unmount } = open()
    expect(document.body.style.overflow).toBe('hidden')
    fireEvent.keyDown(window, { key: 'Escape' })
    fireEvent.click(container.querySelector('[aria-hidden="true"].fixed')!)
    fireEvent.click(screen.getByLabelText('auth.close_window'))
    expect(onClose).toHaveBeenCalledTimes(3)
    unmount()
    expect(document.body.style.overflow).toBe('')
  })
})
