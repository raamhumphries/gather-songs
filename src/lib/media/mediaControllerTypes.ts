// ============================================================
// src/lib/media/mediaControllerTypes.ts  (v0.11.102 — C-10)
//
// The public options / return types of `useMediaController`, moved
// verbatim out of the hook file (which re-exports them, so imports
// from '@/lib/media/useMediaController' keep working).
// ============================================================

export interface MediaControllerOptions {
  /** Required DOM refs. Parent provides one element per driver
   *  (so the parent owns layout / visibility). */
  audioRef:        React.RefObject<HTMLAudioElement | null>
  youtubeMountRef: React.RefObject<HTMLDivElement | null>
  spotifyMountRef: React.RefObject<HTMLDivElement | null>

  /** Fired when the current track finishes naturally. The parent
   *  should advance the queue. */
  onEnded: () => void

  /** Fired when the current track fails to load / play. The
   *  parent typically shows a toast and advances. The string is
   *  a short ready-to-display sentence in the active locale. */
  onError: (msg: string) => void

  /**
   * Pre-localized error sentences for the 6 distinct error cases the
   * controller can emit. v0.11.58 — added so the hook itself stays free
   * of language literals. The parent component (ListeningMode) builds
   * this object via the i18n `t()` function and passes it in.
   */
  errorMessages: {
    /** Player isn't initialized yet (audio/youtube/spotify ref not ready) */
    notReady: string
    /** No audio URL on the song row */
    noAudioUrl: string
    /** YouTube playback error from the IFrame API */
    youtubeUnavailable: string
    /** YouTube IFrame API failed to load (likely 3rd-party content block) */
    youtubeLoadFailed: string
    /** Spotify playback error */
    spotifyUnavailable: string
    /** Spotify IFrame API failed to load */
    spotifyLoadFailed: string
    /** Native <audio> element fired an `error` event */
    audioFileFailed: string
  }

  /** Linear 0-1; native uses directly, YouTube is rescaled
   *  internally. Spotify ignores (no API surface). */
  volume:  number
  muted:   boolean

  /** Until this is true, the controller only LOADS new tracks
   *  and never auto-plays them. Flip it after the user clicks
   *  the play button once. */
  hasUserInteracted: boolean
}

export interface MediaController {
  /** Best-effort play. Resolves true if playback actually
   *  started, false otherwise (no source, autoplay block, …). */
  play:  () => Promise<boolean>
  pause: () => void
  /** Seconds from start. */
  seek:  (seconds: number) => void

  /** Live state. Updated through internal subscriptions. */
  isPlaying:   boolean
  currentTime: number
  duration:    number
  isLoading:   boolean
}
