/**
 * src/test/rating-save-errors.test.tsx  (v0.11.89 — status-board U-3a)
 *
 * - `src/lib/saveError.ts`: the user-facing message keeps a short,
 *   safe error code; the failure is reported to Sentry.
 * - `<CreatorReviewControl>`: a failed save shows that message (with
 *   the code) in an alert; a successful save refreshes the page so the
 *   new average shows.
 *
 * The aggregate bug itself lives in SQL (fixed by m019) and is guarded
 * by `trigger-security-definer.test.ts`.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mocks = vi.hoisted(() => ({
  upsert: vi.fn(),
  refresh: vi.fn(),
  capture: vi.fn(),
}))

vi.mock('@/lib/monitoring', () => ({ captureMonitoredError: mocks.capture }))
vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({ from: () => ({ upsert: mocks.upsert }) }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh, push: vi.fn() }) }))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import { errorCode, formatSaveError, reportSaveError } from '@/lib/saveError'
import { CreatorReviewControl } from '@/c/pro/CreatorReviewControl'

describe('saveError helpers', () => {
  it('keeps only short, safe codes', () => {
    expect(errorCode({ code: '42501' })).toBe('42501')
    expect(errorCode({ code: 'PGRST116' })).toBe('PGRST116')
    expect(errorCode({ code: '<script>' })).toBeNull()
    expect(errorCode({ code: 'x'.repeat(20) })).toBeNull()
    expect(errorCode(null)).toBeNull()
    expect(errorCode('boom')).toBeNull()
  })

  it('appends the code when there is one', () => {
    expect(formatSaveError('נכשל', { code: '42501' })).toBe('נכשל (42501)')
    expect(formatSaveError('נכשל', { message: 'no code' })).toBe('נכשל')
  })

  it('reports to monitoring with code/details and returns the message', () => {
    const msg = reportSaveError('failed', { code: '23505', details: 'dup', hint: null }, {
      route: 'pro/review', userId: 'u1', extra: { op: 'upsert' },
    })
    expect(msg).toBe('failed (23505)')
    expect(mocks.capture).toHaveBeenCalledWith(expect.any(Error), {
      route: 'pro/review',
      userId: 'u1',
      extra: { code: '23505', details: 'dup', hint: null, op: 'upsert' },
    })
  })
})

describe('<CreatorReviewControl> save outcome', () => {
  beforeEach(() => {
    mocks.upsert.mockReset()
  })

  function renderControl() {
    render(
      <CreatorReviewControl
        reviewee_id="reviewee"
        reviewee_name="נועה"
        isAuthenticated
        currentUserId="me"
        existingReview={null}
      />,
    )
  }

  async function rateFourAndSubmit() {
    await userEvent.click(screen.getAllByRole('button', { name: 'reviews.star_aria' })[3])
    await userEvent.click(screen.getByRole('button', { name: /reviews.publish_btn/ }))
  }

  it('shows the failure with its code in an alert, and reports it', async () => {
    mocks.upsert.mockResolvedValue({ error: { code: '42501', message: 'rls' } })
    renderControl()
    await rateFourAndSubmit()
    expect((await screen.findByRole('alert')).textContent).toBe('reviews.error_save_retry (42501)')
    expect(mocks.capture).toHaveBeenCalled()
    expect(mocks.refresh).not.toHaveBeenCalled()
  })

  it('upserts the rating and refreshes the page on success', async () => {
    mocks.upsert.mockResolvedValue({ error: null })
    renderControl()
    await rateFourAndSubmit()
    await vi.waitFor(() => expect(mocks.refresh).toHaveBeenCalled())
    expect(mocks.upsert.mock.calls[0][0]).toMatchObject({ reviewee_id: 'reviewee', reviewer_id: 'me', rating: 4 })
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
