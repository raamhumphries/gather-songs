'use client'

import { LLink as Link } from '@/c/ui/LLink'
import { ExternalLink, Radio } from 'lucide-react'
import { localizeMediaSourceTooltip, localizeReadiness, type MediaSourceLabel } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import type { SongWithProfile } from '@/t/database'
import { SongCover } from '@/c/ui/SongCover'

/**
 * src/c/sng/listening/ListeningTrackInfo.tsx  (v0.11.97 — C-7)
 *
 * The left part of the compact strip: cover (uploaded, else the song's
 * generated cover — v0.11.132; a radio placeholder when nothing is queued),
 * title + "open song" links, the source badge (MP3 / Suno / YouTube /
 * Spotify), creator · genre · readiness — or, with nothing queued, why.
 * Split out of `ListeningMode.tsx` verbatim.
 *
 * Behaviour lock: `src/test/listening-mode.render.test.tsx`.
 */

interface ListeningTrackInfoProps {
  song: SongWithProfile | null
  sourceLabel: MediaSourceLabel | null
  loadingSource: boolean
  resolving: boolean
  sourceError: string | null
}

export function ListeningTrackInfo({ song: currentSong, sourceLabel, loadingSource, resolving, sourceError }: ListeningTrackInfoProps) {
  const { t, locale } = useTranslation()
  return (
    <>
      {/* Cover / placeholder */}
      <div
        className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden flex-shrink-0 flex items-center justify-center"
        style={{
          background:
            'linear-gradient(135deg, rgba(0,229,255,0.18), rgba(168,85,247,0.18))',
          border: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        {currentSong?.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={currentSong.cover_url}
            alt=""
            className="w-full h-full object-cover"
          />
        ) : currentSong ? (
          // v0.11.132 — the song's generated cover; the radio icon stays
          // only for "nothing queued".
          <SongCover songId={currentSong.id} genre={currentSong.genre} style={currentSong.cover_style} variant={currentSong.cover_variant} eager className="w-full h-full" />
        ) : (
          <Radio className="w-5 h-5 text-cyan-300/80" aria-hidden="true" />
        )}
      </div>

      {/* Track info */}
      <div className="flex-1 min-w-0">
        {currentSong ? (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <Link
                href={`/songs/${currentSong.id}`}
                className="text-sm sm:text-base font-bold text-white truncate hover:text-cyan-300 transition-colors"
                title={currentSong.title}
              >
                {currentSong.title}
              </Link>
              <Link
                href={`/songs/${currentSong.id}`}
                className="hidden sm:inline-flex text-white/60 hover:text-cyan-300 transition-colors"
                title={t('listening.open_song_title')}
                aria-label={t('listening.open_song_title')}
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
              {/* Source label badge — 0.11.49 */}
              {sourceLabel && (
                <span
                  className={cn(
                    'hidden md:inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded-md border',
                    sourceLabel === 'MP3'     && 'bg-cyan-400/10 border-cyan-400/40 text-cyan-200',
                    sourceLabel === 'Suno'    && 'bg-violet-400/10 border-violet-400/40 text-violet-200',
                    sourceLabel === 'YouTube' && 'bg-red-400/10 border-red-400/40 text-red-200',
                    sourceLabel === 'Spotify' && 'bg-lime-400/10 border-lime-400/40 text-lime-200',
                  )}
                  title={localizeMediaSourceTooltip(sourceLabel, locale)}
                >
                  {sourceLabel}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-white/55 truncate">
              <span className="truncate">
                {currentSong.profiles?.display_name ||
                  currentSong.profiles?.username ||
                  t('listening.creator_fallback')}
              </span>
              {currentSong.genre && (
                <>
                  <span className="text-white/55">·</span>
                  <span className="truncate">{currentSong.genre}</span>
                </>
              )}
              {currentSong.readiness && (
                <>
                  <span className="text-white/55 hidden sm:inline">·</span>
                  <span className="hidden sm:inline truncate">
                    {localizeReadiness(currentSong.readiness, locale)}
                  </span>
                </>
              )}
            </div>
          </>
        ) : (
          <div className="text-sm text-white/55 truncate">
            {loadingSource
              ? t('listening.loading_library')
              : resolving
                ? t('listening.preparing_song')
                : sourceError
                  ? sourceError
                  : t('listening.no_song')}
          </div>
        )}
      </div>
    </>
  )
}
