'use client'

import { useState } from 'react'
import { SlidersHorizontal, X, Radio } from 'lucide-react'
import { SongGrid } from './SongGrid'
import { ListeningMode } from './ListeningMode'
import { ResultsAnnouncer } from '@/c/ui/ResultsAnnouncer'
import { useTranslation } from '@/i18n/I18nProvider'
import type { SongWithProfile } from '@/t/database'

interface SongsPageClientProps {
  songs: SongWithProfile[]
  /** v0.11.138 — all songs matching the filters (the grid shows one page). */
  total?: number
  /** v0.11.138 — the server-rendered pager, under the grid. */
  pager?: React.ReactNode
  /** v0.11.140 — "mixed / newest first", beside the count (no search / filter). */
  orderToggle?: React.ReactNode
  currentUserId?: string
  filtersComponent: React.ReactNode
  /** v0.11.108 — `?listen=1` opens the player straight away. */
  initialListenOpen?: boolean
  /** v0.11.148 — the grid's empty message when a special filter is on ("people I follow"). */
  emptyMessage?: string
  emptyAction?: { href: string; label: string }
}

export function SongsPageClient({ songs, total, currentUserId, filtersComponent, pager = null, orderToggle = null, initialListenOpen = false, emptyMessage, emptyAction }: SongsPageClientProps) {
  const { t } = useTranslation()
  // v0.11.138 — counts say how many songs match, not how many fit on this page.
  const count = total ?? songs.length
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  // 0.11.46 — Listening Mode (sticky bottom radio-style player).
  // Opens on demand from the toolbar above the grid; passes the
  // server-loaded `songs` array as the seed pool for the "current"
  // source. Personal sources (saves / creators / recommended) are
  // fetched lazily by <ListeningMode /> itself.
  const [listenOpen, setListenOpen] = useState(initialListenOpen)

  return (
    <>
      {/*
        Polite live-region announcement for screen readers (v0.11.60).
        Fires when the filtered result count changes — after the
        initial mount only — so SR users hear "X songs match the
        current filters" within a few hundred ms of a filter toggle
        or search-box edit. See c/ui/ResultsAnnouncer.tsx for the
        debounce + first-mount-silent semantics.
      */}
      <ResultsAnnouncer
        count={count}
        messageKey="a11y.results.songs_count"
        zeroMessageKey="a11y.results.songs_count_zero"
      />

      {/* Toolbar — listening + mobile filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3 justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-white/60">
            {t('songs.results_count_short').replace('{count}', String(count))}
          </p>
          {orderToggle}
        </div>
        <div className="flex items-center gap-2">
          {/* Listening Mode toggle — visible on all viewport sizes */}
          <button
            type="button"
            onClick={() => setListenOpen((v) => !v)}
            aria-pressed={listenOpen}
            className={
              listenOpen
                ? 'inline-flex items-center gap-2 text-sm font-medium px-3 py-2 rounded-xl border border-cyan-400/60 bg-cyan-400/15 text-cyan-200 shadow-[0_0_22px_rgba(0,229,255,0.25)] transition-all'
                : 'inline-flex items-center gap-2 text-sm font-medium px-3 py-2 rounded-xl border border-white/10 bg-white/5 text-white/75 hover:text-white hover:border-white/30 hover:bg-white/10 transition-all'
            }
            title={t('songs.listening_mode_tooltip')}
          >
            <Radio className="w-4 h-4" />
            <span>{listenOpen ? t('songs.listening_mode_active') : t('songs.listening_mode')}</span>
          </button>

          {/* Mobile filter toggle */}
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden btn-ghost flex items-center gap-2 text-sm"
          >
            <SlidersHorizontal className="w-4 h-4" />
            {t('common.filter')}
          </button>
        </div>
      </div>

      {/* Mobile filters drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div
            className="absolute bottom-0 right-0 left-0 rounded-t-3xl p-6 max-h-[85vh] overflow-y-auto"
            style={{ background: 'rgba(12,12,20,0.98)', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-semibold text-white">{t('songs.mobile_filters_title')}</h2>
              <button
                onClick={() => setMobileFiltersOpen(false)}
                className="btn-ghost p-2"
                aria-label={t('common.close')}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {filtersComponent}
            <button
              onClick={() => setMobileFiltersOpen(false)}
              className="btn-cyan w-full mt-6"
            >
              {t('songs.show_results_count').replace('{count}', String(count))}
            </button>
          </div>
        </div>
      )}

      {/* Desktop layout */}
      <div className="flex gap-8 items-start">
        {/* Sidebar - desktop only */}
        <aside className="hidden lg:block w-64 flex-shrink-0 glass rounded-2xl p-4 sticky top-24">
          {filtersComponent}
        </aside>

        {/* Grid */}
        <main className="flex-1 min-w-0">
          {/* v0.11.67 — visible section heading above the grid. Before
              this release the /songs page outline jumped h1 (page title
              "גלה שירים" / "Discover Songs") directly to the SongCard h3s
              inside the grid, skipping h2. This heading closes that gap
              — it's a real top-level section heading for the grid that
              follows it, sibling to other page-level h2s elsewhere in
              the app (matches the post-v0.11.66 convention of section
              headings at h2 under a page-level h1, with content cards
              at h3 underneath). Tailwind utilities match the
              `font-semibold text-white` convention established on the
              song detail page in v0.11.66. No conditional swap to
              "תוצאות החיפוש" — the heading is a stable structural
              landmark for screen-reader heading navigation; the
              "{count} songs found" line below already conveys the
              search-results vs all-songs distinction visually. */}
          <h2 className="font-semibold text-white text-lg mb-3">
            {t('songs.page_grid_heading')}
          </h2>
          <div className="hidden lg:block mb-4 text-sm text-white/60">
            {t('songs.results_count_long').replace('{count}', String(count))}
          </div>
          <SongGrid
            songs={songs}
            currentUserId={currentUserId}
            emptyMessage={emptyMessage ?? t('songs.empty_no_match')}
            emptyAction={emptyAction}
          />
          {pager}
        </main>
      </div>

      {/* Bottom spacer — pushes content up while the player is open so
          the footer / last grid row don't sit under the sticky bar.
          Tracks the player's collapsed/expanded height roughly: the
          collapsed strip is ~64px, expanded panel ~210px. We reserve
          enough for the expanded shape (the default) so layout doesn't
          jump when the user toggles it. */}
      {listenOpen && <div aria-hidden="true" className="h-56 sm:h-52" />}

      {listenOpen && (
        <ListeningMode
          initialSongs={songs}
          currentUserId={currentUserId}
          onClose={() => setListenOpen(false)}
        />
      )}
    </>
  )
}
