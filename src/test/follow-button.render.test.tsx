/**
 * src/test/follow-button.render.test.tsx  (v0.11.148 — CRS-1)
 *
 * <FollowButton> in every state: guest (a sign-in link that comes back),
 * not following, following, saving, and a failed write — which is shown
 * with its code and puts the button back (src/lib/saveError.ts).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  deleteEq2: vi.fn(),
  deleteCalls: [] as unknown[][],
  refresh: vi.fn(),
  capture: vi.fn(),
}))

vi.mock('@/lib/monitoring', () => ({ captureMonitoredError: mocks.capture }))
vi.mock('@/lib/sb/client', () => ({
  createClient: () => ({
    from: (table: string) => ({
      insert: (row: unknown) => mocks.insert(table, row),
      delete: () => ({
        eq: (c1: string, v1: string) => ({
          eq: (c2: string, v2: string) => {
            mocks.deleteCalls.push([table, c1, v1, c2, v2])
            return mocks.deleteEq2()
          },
        }),
      }),
    }),
  }),
}))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh, push: vi.fn() }) }))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import { FollowButton } from '@/c/pro/FollowButton'

beforeEach(() => {
  mocks.insert.mockReset()
  mocks.deleteEq2.mockReset()
  mocks.deleteCalls.length = 0
  mocks.refresh.mockReset()
})

describe('<FollowButton>', () => {
  it('a guest gets a sign-in link with reason=follow that comes back to the page', () => {
    render(<FollowButton profileId="p" name="נועה" viewerId={null} initialFollowing={false} returnPath="/pro/noa" />)
    const link = screen.getByRole('link', { name: 'follow.follow_aria' })
    const href = link.getAttribute('href') ?? ''
    expect(href).toContain('auth=login')
    expect(href).toContain('reason=follow')
    expect(decodeURIComponent(href)).toContain('returnTo=/pro/noa')
    expect(link.textContent).toContain('follow.follow')
  })

  it('follow: inserts as the reader, shows "following", refreshes the counts', async () => {
    mocks.insert.mockResolvedValue({ error: null })
    render(<FollowButton profileId="p" name="נועה" viewerId="me" initialFollowing={false} returnPath="/pro/noa" />)
    const button = screen.getByRole('button')
    expect(button.getAttribute('aria-pressed')).toBe('false')
    await userEvent.click(button)
    expect(mocks.insert).toHaveBeenCalledWith('user_follows', { follower_id: 'me', followee_id: 'p' })
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(button.textContent).toContain('follow.following')
    expect(mocks.refresh).toHaveBeenCalled()
  })

  it('unfollow: deletes only my row for that person', async () => {
    mocks.deleteEq2.mockResolvedValue({ error: null })
    render(<FollowButton profileId="p" name="נועה" viewerId="me" initialFollowing returnPath="/pro/noa" />)
    const button = screen.getByRole('button')
    expect(button.getAttribute('aria-pressed')).toBe('true')
    await userEvent.click(button)
    expect(mocks.deleteCalls).toEqual([['user_follows', 'follower_id', 'me', 'followee_id', 'p']])
    expect(button.getAttribute('aria-pressed')).toBe('false')
  })

  it('a failed write is shown with its code and the button goes back', async () => {
    mocks.insert.mockResolvedValue({ error: { code: '42501', message: 'denied' } })
    render(<FollowButton profileId="p" name="נועה" viewerId="me" initialFollowing={false} returnPath="/pro/noa" />)
    const button = screen.getByRole('button')
    await userEvent.click(button)
    expect((await screen.findByRole('alert')).textContent).toContain('follow.save_error (42501)')
    expect(button.getAttribute('aria-pressed')).toBe('false')
    expect(mocks.refresh).not.toHaveBeenCalled()
  })

  it('the screen-reader label does not change with the state — aria-pressed does', async () => {
    mocks.insert.mockResolvedValue({ error: null })
    render(<FollowButton profileId="p" name="נועה" viewerId="me" initialFollowing={false} returnPath="/pro/noa" />)
    const button = screen.getByRole('button')
    expect(button.getAttribute('aria-label')).toBe('follow.follow_aria')
    await userEvent.click(button)
    expect(button.getAttribute('aria-label')).toBe('follow.follow_aria')
    expect(button.getAttribute('aria-pressed')).toBe('true')
  })

  it('a follow that already exists (23505, another tab) counts as done, not as an error', async () => {
    mocks.insert.mockResolvedValue({ error: { code: '23505', message: 'duplicate key' } })
    render(<FollowButton profileId="p" name="נועה" viewerId="me" initialFollowing={false} returnPath="/pro/noa" />)
    const button = screen.getByRole('button')
    await userEvent.click(button)
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('alert')).toBeNull()
    expect(mocks.refresh).toHaveBeenCalled()
  })

  it('the compact pill keeps the same behaviour', async () => {
    mocks.insert.mockResolvedValue({ error: null })
    render(<FollowButton profileId="p" name="נועה" viewerId="me" initialFollowing={false} returnPath="/songs/s" variant="compact" />)
    await userEvent.click(screen.getByRole('button'))
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('true')
  })
})
