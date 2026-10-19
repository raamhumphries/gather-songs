'use client'

import type { RefObject } from 'react'
import { Eye, EyeOff, Info } from 'lucide-react'
import { localizeSpotifyPreviewNotice } from '@/lib/constants'
import { useTranslation } from '@/i18n/I18nProvider'

/**
 * src/c/sng/listening/ListeningEmbeds.tsx  (v0.11.97 — C-7)
 *
 * The Spotify and YouTube mount points + the YouTube video toggle,
 * split out of `ListeningMode.tsx` verbatim.
 *
 * Both mounts stay in the DOM for as long as ListeningMode is open
 * (v0.11.50): the IFrame controllers hold references to the iframes
 * they inject, so unmounting the wrapper on a driver change left them
 * driving dead iframes. When a mount isn't showing it sits offscreen
 * (`left/top: -9999`, 1×1 — not `display:none`, which pauses audio in
 * some browsers). YouTube has three states: not the driver → offscreen;
 * driver, video hidden → offscreen but playing; video showing → inline
 * 240×135, the size its iframe is constructed at (useMediaController).
 *
 * Behaviour lock: `src/test/listening-mode.render.test.tsx`.
 */

const OFFSCREEN = { position: 'fixed', left: -9999, top: -9999, width: 1, height: 1, pointerEvents: 'none' } as const

interface ListeningEmbedsProps {
  activeDriver: string | null
  showVideo: boolean
  onToggleVideo: () => void
  spotifyMountRef: RefObject<HTMLDivElement | null>
  youtubeMountRef: RefObject<HTMLDivElement | null>
}

export function ListeningEmbeds({ activeDriver, showVideo, onToggleVideo, spotifyMountRef, youtubeMountRef }: ListeningEmbedsProps) {
  const { t, locale } = useTranslation()
  const spotify = activeDriver === 'spotify'
  const ytVisible = activeDriver === 'youtube' && showVideo

  return (
    <>
      <div
        className={spotify ? 'px-3 sm:px-4 pb-2' : ''}
        style={spotify ? undefined : OFFSCREEN}
        aria-hidden={!spotify}
      >
        <div
          ref={spotifyMountRef}
          className={spotify ? 'rounded-xl overflow-hidden' : ''}
          style={spotify ? { background: 'rgba(0,0,0,0.40)' } : { width: 1, height: 1 }}
          aria-label={t('listening.spotify_player_aria')}
        />
        {spotify && (
          <div
            className="mt-1.5 inline-flex items-start gap-1.5 text-[10px] text-amber-200/85 leading-snug"
            role="note"
          >
            <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
            <span>{localizeSpotifyPreviewNotice(locale)}</span>
          </div>
        )}
      </div>

      <div
        className={ytVisible ? 'px-3 sm:px-4 pb-2 transition-all' : ''}
        style={ytVisible ? undefined : OFFSCREEN}
        aria-hidden={!ytVisible}
      >
        <div
          ref={youtubeMountRef}
          className={ytVisible ? 'rounded-xl overflow-hidden mx-auto' : ''}
          style={ytVisible ? { width: 240, height: 135, background: '#000' } : { width: 1, height: 1 }}
          aria-label={t('listening.youtube_player_aria')}
        />
      </div>

      {/* Video toggle pill — only when YouTube driver is active. */}
      {activeDriver === 'youtube' && (
        <div className="px-3 sm:px-4 pb-2 flex justify-end">
          <button
            type="button"
            onClick={onToggleVideo}
            className="inline-flex items-center gap-1.5 text-[11px] text-white/55 hover:text-white transition-colors px-2 py-1 rounded-md border border-white/10 hover:border-white/30"
            aria-pressed={showVideo}
            title={showVideo ? t('listening.video_hide_title') : t('listening.video_show_title')}
          >
            {showVideo ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            {showVideo ? t('listening.video_hide_btn') : t('listening.video_show_btn')}
          </button>
        </div>
      )}
    </>
  )
}
