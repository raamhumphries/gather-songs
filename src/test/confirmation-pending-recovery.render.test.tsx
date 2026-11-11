/**
 * src/test/confirmation-pending-recovery.render.test.tsx  (v0.11.86)
 *
 * Behaviour lock for `<ConfirmationPendingRecovery>` — the "check
 * spam" hint + "resend confirmation email" button extracted out of
 * AuthModal.tsx in v0.11.86. Pins the v0.11.85 behaviour so the
 * extraction (and any future refactor) can't silently change it:
 *
 *   - idle → click → `supabase.auth.resend({ type: 'signup', email })`
 *   - success → button shows the "sent" label and stays disabled
 *   - provider error → message surfaced in a role="alert" paragraph
 *     wired to the button via aria-describedby, button re-enabled
 *
 * Supabase and the i18n hook are mocked; `t()` returns the raw key.
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const resend = vi.hoisted(() => vi.fn())

vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({ auth: { resend } }),
}))

vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import { ConfirmationPendingRecovery } from '@/c/auth/ConfirmationPendingRecovery'

describe('<ConfirmationPendingRecovery> (v0.11.86)', () => {
  it('shows the spam hint and an enabled resend button', () => {
    render(<ConfirmationPendingRecovery email="a@b.co" />)
    expect(screen.getByText('auth.check_spam_hint')).toBeTruthy()
    const button = screen.getByRole('button', { name: 'auth.resend_email_button' })
    expect((button as HTMLButtonElement).disabled).toBe(false)
  })

  it('calls supabase.auth.resend for the signup email and ends in the "sent" state', async () => {
    resend.mockResolvedValueOnce({ error: null })
    render(<ConfirmationPendingRecovery email="a@b.co" />)
    await userEvent.click(screen.getByRole('button', { name: 'auth.resend_email_button' }))

    expect(resend).toHaveBeenCalledTimes(1)
    expect(resend.mock.calls[0][0]).toMatchObject({ type: 'signup', email: 'a@b.co' })
    expect(resend.mock.calls[0][0].options.emailRedirectTo).toMatch(/\/auth\/callback$/)

    const sent = await screen.findByRole('button', { name: 'auth.resend_email_sent' })
    expect((sent as HTMLButtonElement).disabled).toBe(true)
    await userEvent.click(sent)
    expect(resend).toHaveBeenCalledTimes(1)
  })

  it('surfaces a provider error as an alert linked to the button', async () => {
    resend.mockResolvedValueOnce({ error: new Error('Email address is invalid') })
    render(<ConfirmationPendingRecovery email="a@b.co" />)
    const button = screen.getByRole('button', { name: 'auth.resend_email_button' })
    await userEvent.click(button)

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe('Email address is invalid')
    await waitFor(() => expect(button.getAttribute('aria-describedby')).toBe(alert.id))
    expect((button as HTMLButtonElement).disabled).toBe(false)
  })

  it('falls back to the localized error key when the failure is not an Error', async () => {
    resend.mockRejectedValueOnce('boom')
    render(<ConfirmationPendingRecovery email="a@b.co" />)
    await userEvent.click(screen.getByRole('button', { name: 'auth.resend_email_button' }))
    expect((await screen.findByRole('alert')).textContent).toBe('auth.resend_email_error')
  })
})
