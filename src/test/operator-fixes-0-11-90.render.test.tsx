/**
 * src/test/operator-fixes-0-11-90.render.test.tsx  (v0.11.90)
 *
 * Three fixes from the operator's phone screenshots after v0.11.89:
 *   1. Map: the open filter panel must sit above the legend / location
 *      buttons (both were z-[1000]; the later stack painted over it).
 *   2. Creator reviews: the list must show reviews that arrive after a
 *      router.refresh() (it ignored new `initialReviews` → stuck at 0).
 *   3. Song rating: tapping the star you gave removes the rating, and an
 *      explicit "remove rating" action exists; another star updates it.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import type { CreatorReviewWithReviewer } from '@/t/database'

const mocks = vi.hoisted(() => ({
  upsert: vi.fn(),
  deleteEqs: vi.fn(),
  refresh: vi.fn(),
}))

vi.mock('@/lib/sb/client', () => {
  const channel = { on: () => channel, subscribe: () => channel }
  return {
    createClient: () => ({
      auth: { getUser: async () => ({ data: { user: { id: 'me' } } }) },
      channel: () => channel,
      removeChannel: () => {},
      from: () => ({
        upsert: mocks.upsert,
        delete: () => {
          const eqs: [string, unknown][] = []
          const builder = {
            eq: (col: string, val: unknown) => {
              eqs.push([col, val])
              if (eqs.length === 2) { mocks.deleteEqs(eqs); return Promise.resolve({ error: null }) }
              return builder
            },
          }
          return builder
        },
      }),
    }),
  }
})
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocks.refresh, push: vi.fn() }) }))
vi.mock('@/lib/monitoring', () => ({ captureMonitoredError: vi.fn() }))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => key, locale: 'he' }),
}))

import { MapFilters } from '@/c/map/MapFilters'
import { CreatorReviewsList } from '@/c/pro/CreatorReviewsList'
import { SongRatingControl } from '@/c/sng/SongRatingControl'

describe('1. map filter panel stacking', () => {
  it('rises above the bottom-right overlays while open', () => {
    render(
      <MapFilters
        availableExpertiseTags={['כותב/ת מילים']}
        availableLookingForTags={[]}
        selectedExpertise={[]}
        selectedLookingFor={[]}
        onExpertiseChange={() => {}}
        onLookingForChange={() => {}}
        onClearFilters={() => {}}
        filteredCount={3}
        totalCount={3}
        currentUserMapLocation={null}
        distance={{ source: 'none', center: null, radiusKm: 10 }}
        onDistanceSourceChange={() => {}}
        onDistanceRadiusChange={() => {}}
        onStartPickingCenter={() => {}}
        isPickingCenter={false}
      />,
    )
    const wrapper = screen.getByTestId('map-filters')
    expect(wrapper.className).toContain('z-[1000]')
    fireEvent.click(screen.getByRole('button', { name: /map.filters_title/ }))
    expect(wrapper.className).toContain('z-[1020]')
    expect(wrapper.className).not.toContain('z-[1000]')
  })
})

describe('2. creator reviews list', () => {
  const review: CreatorReviewWithReviewer = {
    id: 'r1', reviewee_id: 'p1', reviewer_id: 'me', rating: 5, review_text: 'מעולה',
    created_at: '2026-10-18T00:00:00Z', updated_at: '2026-10-18T00:00:00Z',
    reviewer: { id: 'me', username: 'me', display_name: 'אני', avatar_url: null },
  }

  it('shows reviews that arrive after a refresh', async () => {
    const { rerender } = render(<CreatorReviewsList revieweeId="p1" initialReviews={[]} currentUserId="me" />)
    expect(screen.queryByText('מעולה')).toBeNull()
    rerender(<CreatorReviewsList revieweeId="p1" initialReviews={[review]} currentUserId="me" />)
    await waitFor(() => expect(screen.getByText('מעולה')).toBeTruthy())
  })
})

describe('3. song rating can be removed or changed', () => {
  beforeEach(() => {
    mocks.upsert.mockReset().mockResolvedValue({ error: null })
    mocks.deleteEqs.mockReset()
  })

  function renderRating(userRating: number | null) {
    render(
      <SongRatingControl songId="s1" averageRating={4} ratingCount={2} userRating={userRating} isAuthenticated isOwner={false} />,
    )
  }
  const stars = () => screen.getAllByRole('button', { name: 'rating.aria_label' })

  it('explains how to rate when you have not rated yet', () => {
    renderRating(null)
    expect(screen.getByText('rating.hint')).toBeTruthy()
  })

  it('tapping the same star removes the rating', async () => {
    renderRating(4)
    expect(stars()[3].getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(stars()[3])
    await waitFor(() => expect(mocks.deleteEqs).toHaveBeenCalledWith([['song_id', 's1'], ['rater_id', 'me']]))
    expect(mocks.upsert).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.getByText('rating.hint')).toBeTruthy())
  })

  it('the "remove rating" button removes it too', async () => {
    renderRating(3)
    fireEvent.click(screen.getByRole('button', { name: 'rating.remove' }))
    await waitFor(() => expect(mocks.deleteEqs).toHaveBeenCalled())
  })

  it('another star updates the rating', async () => {
    renderRating(4)
    fireEvent.click(stars()[1])
    await waitFor(() => expect(mocks.upsert).toHaveBeenCalled())
    expect(mocks.upsert.mock.calls[0][0]).toMatchObject({ song_id: 's1', rater_id: 'me', rating: 2 })
    expect(mocks.deleteEqs).not.toHaveBeenCalled()
  })
})
