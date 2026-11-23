'use client'

// ============================================================
// ListeningModePanel (v0.11.79)
//
// The expanded panel of Listening Mode, rendered BELOW the
// compact strip when `expanded=true`. Contains:
//
//   • the source picker (current / saves / creators /
//     recommended) with the GuestPrompt for personal sources;
//   • the source-error banner;
//   • the desktop volume control + the filters toggle;
//   • the optional genre + readiness chips (when filters
//     are open);
//   • the queue info / empty-state / loading row at the
//     bottom of the panel.
//
// Extracted out of ListeningMode.tsx during the v0.11.79
// file-splitting refactor. Behaviour preserved exactly:
// every aria-label, every conditional, every chip style is
// identical to the inline version it replaces.
//
// Why so many props: the panel is a thin UI layer over state
// that the parent owns (source, filters, volume) plus state
// that lives in the useListeningPool hook (loadingSource,
// sourceError). React's data-down/events-up pattern says
// the parent passes both — there's no shared store. The
// trade-off (lots of props) is acceptable because every prop
// is a primitive or a simple setter, and the boundary is
// clear: this component renders, the parent owns state.
// ============================================================

import { Loader2, Music2, Info, ListFilter, Volume2, VolumeX, Heart, Users, Sparkles } from 'lucide-react'
import { LLink as Link } from '@/c/ui/LLink'
import { GuestPrompt } from '@/c/ui/GuestPrompt'
import {
  GENRES,
  READINESS_LABELS,
  localizeListeningSourceShortLabel,
  localizeListeningSourceDescription,
  localizeReadiness,
  type ListeningSource,
} from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { SongWithProfile, ReadinessType } from '@/t/database'
import { useTranslation } from '@/i18n/I18nProvider'

const SOURCE_ICONS: Record<ListeningSource, React.ComponentType<{ className?: string }>> = {
  current:     ListFilter,
  saves:       Heart,
  creators:    Users,
  recommended: Sparkles,
}

interface ListeningModePanelProps {
  source: ListeningSource
  onSourceChange: (s: ListeningSource) => void
  genreFilter: string
  onGenreFilterChange: (g: string) => void
  readinessFilter: ReadinessType | ''
  onReadinessFilterChange: (k: ReadinessType | '') => void
  isGuest: boolean
  personalSourceBlocked: boolean
  sourceError: string | null
  songCount: number
  currentIndex: number
  currentSong: SongWithProfile | null
  loadingSource: boolean
  emptyMessage: string | null
  filtersOpen: boolean
  onFiltersOpenChange: (v: boolean) => void
  volume: number
  onVolumeChange: (v: number) => void
  muted: boolean
  onMutedToggle: () => void
  /** v0.11.108 (§0.11.108-B) — a creator's own songs only: one fixed
   *  source instead of the four chips. */
  creatorName?: string
}

export function ListeningModePanel({
  source,
  onSourceChange,
  genreFilter,
  onGenreFilterChange,
  readinessFilter,
  onReadinessFilterChange,
  isGuest,
  personalSourceBlocked,
  sourceError,
  songCount,
  currentIndex,
  currentSong,
  loadingSource,
  emptyMessage,
  filtersOpen,
  onFiltersOpenChange,
  volume,
  onVolumeChange,
  muted,
  onMutedToggle,
  creatorName,
}: ListeningModePanelProps) {
  const { t, locale } = useTranslation()

  const guestPersonalLink = (s: ListeningSource) =>
    `/?auth=login&reason=listen_personal&listen=${s}`

  // v0.11.139 (QA-1) — a render function, not a component declared inside
  // this one (that made a new component type each render → remounts).
  const sourceChip = (s: ListeningSource) => {
    const Icon = SOURCE_ICONS[s]
    const blocked = isGuest && s !== 'current'
    const active = source === s
    if (blocked) {
      return (
        <Link
          href={guestPersonalLink(s)}
          className={cn(
            'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
            'border-cyan-400/30 bg-cyan-400/5 text-white/55 hover:text-cyan-300 hover:border-cyan-400/60',
          )}
          title={localizeListeningSourceDescription(s, locale) + t('listening.source_signin_suffix')}
        >
          <Icon className="w-3.5 h-3.5" />
          {localizeListeningSourceShortLabel(s, locale)}
          <span className="text-[10px] text-cyan-300/70">{t('listening.signin_marker')}</span>
        </Link>
      )
    }
    return (
      <button
        type="button"
        onClick={() => onSourceChange(s)}
        className={cn(
          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all',
          active
            ? 'bg-cyan-400/20 border-cyan-400/60 text-cyan-300 shadow-[0_0_18px_rgba(0,229,255,0.25)]'
            : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:border-white/30',
        )}
        aria-pressed={active}
        title={localizeListeningSourceDescription(s, locale)}
      >
        <Icon className="w-3.5 h-3.5" />
        {localizeListeningSourceShortLabel(s, locale)}
      </button>
    )
  }

  const GenreChip = ({ g }: { g: string }) => (
    <button
      type="button"
      onClick={() => onGenreFilterChange(genreFilter === g ? '' : g)}
      className={cn(
        'px-2.5 py-1 rounded-full text-xs font-medium border transition-all',
        genreFilter === g
          ? 'bg-violet-500/20 border-violet-400/60 text-violet-200'
          : 'bg-white/5 border-white/10 text-white/55 hover:text-white hover:border-white/30',
      )}
    >
      {g}
    </button>
  )

  const ReadinessChip = ({ k }: { k: ReadinessType }) => (
    <button
      type="button"
      onClick={() => onReadinessFilterChange(readinessFilter === k ? '' : (k as ReadinessType))}
      className={cn(
        'px-2.5 py-1 rounded-full text-xs font-medium border transition-all',
        readinessFilter === k
          ? 'bg-lime-400/20 border-lime-400/60 text-lime-200'
          : 'bg-white/5 border-white/10 text-white/55 hover:text-white hover:border-white/30',
      )}
    >
      {localizeReadiness(k, locale)}
    </button>
  )

  return (
    <div
      className="px-3 sm:px-4 pb-3 pt-2 space-y-3"
      style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
    >
      {/* Sources */}
      <div>
        <p className="text-[11px] text-white/65 mb-1.5 font-medium">
          {t('listening.queue_source_heading')}
        </p>
        {creatorName ? (
          <>
            <p className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border bg-cyan-400/20 border-cyan-400/60 text-cyan-300">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              {t('listening.creator_source').replace('{name}', creatorName)}
            </p>
            <p className="text-[11px] text-white/60 mt-1.5 leading-relaxed">
              {t('listening.creator_source_desc')}
            </p>
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">
              {sourceChip('current')}
              {sourceChip('saves')}
              {sourceChip('creators')}
              {sourceChip('recommended')}
            </div>
            <p className="text-[11px] text-white/60 mt-1.5 leading-relaxed">
              {localizeListeningSourceDescription(source, locale)}
            </p>
          </>
        )}
      </div>

      {/* Personal source blocked → GuestPrompt */}
      {personalSourceBlocked && (
        <GuestPrompt
          action={t('listening.guest_action')}
          variant="banner"
          reason="listen_personal"
        />
      )}

      {/* Source error */}
      {sourceError && !personalSourceBlocked && (
        <div
          className="rounded-xl px-3 py-2 text-xs text-amber-200"
          style={{
            background: 'rgba(255,184,0,0.10)',
            border: '1px solid rgba(255,184,0,0.30)',
          }}
        >
          {sourceError}
        </div>
      )}

      {/* Filters toggle */}
      {!personalSourceBlocked && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => onFiltersOpenChange(!filtersOpen)}
            className="inline-flex items-center gap-1.5 text-xs text-white/60 hover:text-white transition-colors"
            aria-expanded={filtersOpen}
          >
            <ListFilter className="w-3.5 h-3.5" />
            {t('listening.filter_more')}
            {(genreFilter || readinessFilter) && (
              <span className="text-[10px] bg-cyan-400/20 text-cyan-300 border border-cyan-400/40 rounded-full px-2 py-0.5">
                {[genreFilter, readinessFilter && localizeReadiness(readinessFilter, locale)]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            )}
          </button>

          {/* Volume — desktop only (mobile uses device buttons) */}
          <div className="hidden sm:flex items-center gap-1.5" dir="ltr">
            <button
              type="button"
              onClick={onMutedToggle}
              className="text-white/55 hover:text-white transition-colors p-1"
              aria-label={muted ? t('listening.unmute_aria') : t('listening.mute_aria')}
            >
              {muted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label={t('listening.volume_aria')}
              className="w-20 h-1 appearance-none bg-white/10 rounded-full cursor-pointer
                [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5
                [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:bg-white
                [&::-webkit-slider-thumb]:rounded-full"
            />
          </div>
        </div>
      )}

      {/* Genre + Readiness chips */}
      {filtersOpen && !personalSourceBlocked && (
        <div className="space-y-2.5 pt-1">
          <div>
            <p className="text-[11px] text-white/65 mb-1.5">{t('listening.genre_label')}</p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onGenreFilterChange('')}
                className={cn(
                  'px-2.5 py-1 rounded-full text-xs font-medium border transition-all',
                  !genreFilter
                    ? 'bg-violet-500/20 border-violet-400/60 text-violet-200'
                    : 'bg-white/5 border-white/10 text-white/55 hover:text-white hover:border-white/30',
                )}
              >
                {t('listening.all')}
              </button>
              {GENRES.map((g) => (
                <GenreChip key={g} g={g} />
              ))}
            </div>
          </div>
          <div>
            <p className="text-[11px] text-white/65 mb-1.5">{t('listening.readiness_label')}</p>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onReadinessFilterChange('')}
                className={cn(
                  'px-2.5 py-1 rounded-full text-xs font-medium border transition-all',
                  !readinessFilter
                    ? 'bg-lime-400/20 border-lime-400/60 text-lime-200'
                    : 'bg-white/5 border-white/10 text-white/55 hover:text-white hover:border-white/30',
                )}
              >
                {t('listening.all')}
              </button>
              {(Object.keys(READINESS_LABELS) as ReadinessType[]).map((k) => (
                <ReadinessChip key={k} k={k} />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Queue info / empty state / loading */}
      {loadingSource ? (
        <div className="text-xs text-white/50 inline-flex items-center gap-1.5">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          {t('listening.loading_library_short')}
        </div>
      ) : emptyMessage ? (
        <div
          className="rounded-xl px-3 py-2.5 text-xs text-white/65 leading-relaxed"
          style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          {emptyMessage}
        </div>
      ) : !personalSourceBlocked ? (
        <div className="flex items-center justify-between text-[11px] text-white/65 flex-wrap gap-2">
          <div className="inline-flex items-center gap-1.5">
            <Music2 className="w-3.5 h-3.5" />
            {/* v0.11.74 — dangerouslySetInnerHTML removed.
                The translation used to embed `<strong>{count}</strong>`
                as inline HTML; now it's three plain JSX nodes,
                with the count wrapped in a real <strong> element.
                Split keys: listening.queue_prefix / suffix. */}
            <span>
              {t('listening.queue_prefix')}
              <strong>{songCount}</strong>
              {t('listening.queue_suffix')}
            </span>
            {currentSong && (
              <>
                <span className="text-white/55 mx-1">·</span>
                <span>
                  {t('listening.now_playing_label')}{' '}
                  <span className="text-cyan-300 font-semibold">
                    {currentIndex + 1}/{songCount}
                  </span>
                </span>
              </>
            )}
          </div>
          <div className="inline-flex items-start gap-1.5 text-white/55">
            <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
            <span className="text-[10px] leading-snug">
              {t('listening.help_blurb')}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  )
}
