/**
 * src/test/reset-password-form.render.test.tsx  (v0.11.144 — §0.11.144-B)
 *
 * Behaviour lock for `<ResetPasswordForm>`, the screen a password
 * recovery link finally reaches. Before v0.11.144 the platform had no
 * such screen at all: `updateUser` appeared nowhere, so the recovery
 * link signed the reader in on `/dash` with the password they had
 * forgotten still in force.
 *
 *   - no recovery session → the one-hour / one-click explanation and a
 *     link that reopens the sign-in dialog, never an input;
 *   - a session → new password + confirmation, mismatches caught
 *     before Supabase is called;
 *   - saved → `updateUser({ password })`, a confirmation, refresh()
 *     for the stale signed-out tree, then `/dash` in the reader's
 *     language;
 *   - Supabase's English-only complaints re-stated in ours.
 *
 * Supabase, the router and the i18n hook are mocked; `t()` returns the
 * raw key. `localePath()` is the real one — the language prefix on the
 * destination is part of what's being locked.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  updateUser: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  locale: { current: 'he' as 'he' | 'en' },
}))

vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({ auth: { getUser: mocks.getUser, updateUser: mocks.updateUser } }),
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: mocks.locale.current }),
}))

import { ResetPasswordForm } from '@/c/auth/ResetPasswordForm'

const signedIn = { data: { user: { id: 'u1' } }, error: null }
const signedOut = { data: { user: null }, error: null }

/** Render and let the `getUser()` round trip settle. */
async function mount() {
  const view = render(<ResetPasswordForm />)
  await act(async () => { await Promise.resolve() })
  return view
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

const submit = async () => {
  await act(async () => { fireEvent.submit(document.querySelector('form')!) })
}

/** Fill both fields and submit. */
async function save(password: string, confirmation = password) {
  type('auth.reset.new_password', password)
  type('auth.reset.confirm_password', confirmation)
  await submit()
}

beforeEach(() => {
  mocks.getUser.mockResolvedValue(signedIn)
  mocks.updateUser.mockResolvedValue({ error: null })
  mocks.locale.current = 'he'
})

afterEach(() => {
  vi.useRealTimers()
})

describe('without a recovery session', () => {
  it('explains the link instead of offering a form', async () => {
    mocks.getUser.mockResolvedValue(signedOut)
    await mount()
    expect(screen.getByText('auth.reset.expired_title')).toBeTruthy()
    expect(screen.getByText('auth.reset.expired_body')).toBeTruthy()
    expect(screen.queryByLabelText('auth.reset.new_password')).toBeNull()
    expect(mocks.updateUser).not.toHaveBeenCalled()
  })

  it('the way back reopens the sign-in dialog, in the reader\'s language', async () => {
    mocks.getUser.mockResolvedValue(signedOut)
    const { unmount } = await mount()
    expect(screen.getByText('auth.reset.expired_cta').closest('a')?.getAttribute('href')).toBe('/?auth=login')
    unmount()

    mocks.locale.current = 'en'
    await mount()
    expect(screen.getByText('auth.reset.expired_cta').closest('a')?.getAttribute('href')).toBe('/en?auth=login')
  })

  // A rejected session is as good as none: happens when the cookie is
  // stale or forged, and `getUser()` asks the Auth server rather than
  // trusting what the browser sent.
  it('a rejected session is treated as no session', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: new Error('invalid claim') })
    await mount()
    expect(screen.getByText('auth.reset.expired_title')).toBeTruthy()
  })
})

describe('with a recovery session', () => {
  it('asks for the password twice and will not submit a mismatch', async () => {
    await mount()
    expect(screen.getByLabelText('auth.reset.new_password')).toBeTruthy()
    await save('secret1', 'secret2')
    expect(mocks.updateUser).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toBe('auth.reset.error_mismatch')
  })

  it('saves the password, confirms, then lands on /dash', async () => {
    vi.useFakeTimers()
    render(<ResetPasswordForm />)
    await act(async () => { await Promise.resolve() })
    await save('secret1')

    expect(mocks.updateUser).toHaveBeenCalledWith({ password: 'secret1' })
    expect(screen.getByRole('status').textContent).toBe('auth.reset.success')
    // The nav and every server component still hold the pre-reset tree.
    expect(mocks.refresh).toHaveBeenCalled()
    expect(mocks.push).not.toHaveBeenCalled()

    await act(async () => { vi.advanceTimersByTime(1500) })
    expect(mocks.push).toHaveBeenCalledWith('/dash')
  })

  it('English readers land on /en/dash', async () => {
    mocks.locale.current = 'en'
    await mount()
    await save('secret1')
    expect(screen.getByText('auth.reset.go_to_dashboard').closest('a')?.getAttribute('href')).toBe('/en/dash')
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith('/en/dash'), { timeout: 3000 })
  })

  it('re-states Supabase\'s English-only complaints', async () => {
    mocks.updateUser.mockResolvedValueOnce({ error: new Error('Password should be at least 6 characters') })
    await mount()
    await save('short')
    expect(screen.getByRole('alert').textContent).toBe('auth.error_password_short')

    mocks.updateUser.mockResolvedValueOnce({ error: new Error('New password should be different from the old password.') })
    await save('secret1')
    expect(screen.getByRole('alert').textContent).toBe('auth.reset.error_same_password')

    // Anything unrecognised is shown as Supabase worded it rather than
    // swallowed — an opaque failure is worse than an English one.
    mocks.updateUser.mockResolvedValueOnce({ error: new Error('Auth session missing!') })
    await save('secret1')
    expect(screen.getByRole('alert').textContent).toBe('Auth session missing!')
    expect(screen.getByLabelText('auth.reset.new_password')).toBeTruthy()
  })

  it('reveals both fields together', async () => {
    await mount()
    const next = screen.getByLabelText('auth.reset.new_password')
    const again = screen.getByLabelText('auth.reset.confirm_password')
    expect(next.getAttribute('type')).toBe('password')
    fireEvent.click(screen.getByLabelText('auth.show_password'))
    expect(next.getAttribute('type')).toBe('text')
    expect(again.getAttribute('type')).toBe('text')
  })
})
