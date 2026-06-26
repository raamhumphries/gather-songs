'use client'

// ============================================================
// useMediaController (0.11.49)
//
// A single React hook that owns three internal media players —
// native HTMLAudioElement, YouTube IFrame Player, and Spotify
// IFrame Controller — and exposes ONE unified imperative surface
// to the parent component (Listening Mode). The active driver is
// selected per-track by `resolveSource()` (in `./resolveSource.ts`)
// and is opaque to the consumer; the controller's `play()` /
// `pause()` / `seek()` operate on whichever driver is currently
// active.
//
// Design pillars:
//
//   • Lazy SDK loading. The YouTube IFrame API script and the
//     Spotify Embed API script are injected into the DOM only
//     when the first track of that kind is selected. The user
//     pays the network cost just-in-time, not on `/songs` mount.
//
//   • Single instance per driver. We keep one YT.Player and one
//     Spotify controller alive across the session — on track
//     change we call `loadVideoById()` / `loadUri()` rather than
//     destroying and recreating. Cuts iframe churn and avoids
//     racy creation when the user mashes "next".
//
//   • Unified events. The hook normalises `ended` / `error` /
//     `time` from three very different APIs into two callbacks
//     (`onEnded`, `onError`) and four state values (`isPlaying`,
//     `currentTime`, `duration`, `isLoading`). The parent stays
//     identical regardless of which driver is mid-play.
//
//   • Autoplay gating. The parent passes `hasUserInteracted`;
//     until it flips true, the hook only LOADS new sources, it
//     never auto-plays them. This dodges the browser's autoplay
//     block on first-load. After the user clicks play once, the
//     next track auto-plays on track change.
//
//   • Cancellation safety. Mashed "next" can fire faster than
//     SDK promises resolve. Every async path checks a ref-backed
//     epoch number; resolutions for stale epochs are dropped.
//
//   • Graceful unmount. Closing the player tears down both
//     iframes and the audio element, with no leaked listeners.
//
// What this hook does NOT do:
//
//   • It doesn't pick the source — `resolveSource()` does that
//     upstream and the result is passed in as a prop.
//
//   • It doesn't manage the queue, the source pools, the filter
//     state, or guest gating — those stay in <ListeningMode>.
//
//   • It doesn't sign Supabase storage URLs — the parent does
//     that (it owns the Supabase client) and passes either an
//     already-signed URL (native) or a video id (youtube).
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ResolvedSource } from './resolveSource'

// ─── Minimal local typings for the third-party SDKs ────────
// We don't pull @types/youtube as a dep because it would bring
// global type pollution into the rest of the project. The
// surface we touch is small enough to type locally.

interface YTPlayerEvent {
  data: number
  target: YTPlayer
}

interface YTPlayer {
  loadVideoById(id: string): void
  cueVideoById(id: string): void
  playVideo(): void
  pauseVideo(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  getCurrentTime(): number
  getDuration(): number
  setVolume(v: number): void  // 0-100
  mute(): void
  unMute(): void
  destroy(): void
  // attaching listeners after construction:
  addEventListener(event: 'onStateChange', listener: (e: YTPlayerEvent) => void): void
  addEventListener(event: 'onError',       listener: (e: YTPlayerEvent) => void): void
  removeEventListener(event: 'onStateChange', listener: (e: YTPlayerEvent) => void): void
  removeEventListener(event: 'onError',       listener: (e: YTPlayerEvent) => void): void
}

interface YTApi {
  Player: new (
    el: HTMLElement | string,
    opts: {
      videoId?: string
      width?: number | string
      height?: number | string
      playerVars?: Record<string, unknown>
      events?: {
        onReady?: (e: { target: YTPlayer }) => void
        onStateChange?: (e: YTPlayerEvent) => void
        onError?: (e: YTPlayerEvent) => void
      }
    },
  ) => YTPlayer
  PlayerState: {
    UNSTARTED: -1
    ENDED: 0
    PLAYING: 1
    PAUSED: 2
    BUFFERING: 3
    CUED: 5
  }
}

interface SpotifyController {
  loadUri(uri: string): void
  play(): void
  resume(): void
  togglePlay(): void
  pause(): void
  seek(seconds: number): void
  destroy(): void
  addListener(event: 'ready' | 'playback_update' | 'error',
              cb: (e: { data: SpotifyPlaybackData }) => void): void
  removeListener(event: 'ready' | 'playback_update' | 'error',
                 cb: (e: { data: SpotifyPlaybackData }) => void): void
}

interface SpotifyPlaybackData {
  isPaused: boolean
  isBuffering: boolean
  duration: number  // milliseconds
  position: number  // milliseconds
}

interface SpotifyIFrameApi {
  createController(
    element: HTMLElement,
    options: { uri: string; width?: string | number; height?: string | number },
    callback: (controller: SpotifyController) => void,
  ): void
}

// Extend the Window type without polluting global.d.ts.
type WinWithSdk = Window & {
  YT?: YTApi
  onYouTubeIframeAPIReady?: () => void
  SpotifyIFrameApi?: SpotifyIFrameApi
  onSpotifyIframeApiReady?: (api: SpotifyIFrameApi) => void
}

// ─── Lazy SDK loaders (singletons across the session) ──────

let ytLoadPromise: Promise<YTApi> | null = null
function loadYouTubeApi(): Promise<YTApi> {
  if (typeof window === 'undefined') return Promise.reject(new Error('SSR'))
  if (ytLoadPromise) return ytLoadPromise
  ytLoadPromise = new Promise<YTApi>((resolve, reject) => {
    const w = window as WinWithSdk
    if (w.YT?.Player) { resolve(w.YT); return }
    const previous = w.onYouTubeIframeAPIReady
    w.onYouTubeIframeAPIReady = () => {
      previous?.()
      if (w.YT?.Player) resolve(w.YT)
      else reject(new Error('YT api ready fired without YT.Player'))
    }
    const tag = document.createElement('script')
    tag.src = 'https://www.youtube.com/iframe_api'
    tag.async = true
    tag.onerror = () => reject(new Error('Failed to load YouTube IFrame API script'))
    document.body.appendChild(tag)
  })
  return ytLoadPromise
}

let spLoadPromise: Promise<SpotifyIFrameApi> | null = null
function loadSpotifyApi(): Promise<SpotifyIFrameApi> {
  if (typeof window === 'undefined') return Promise.reject(new Error('SSR'))
  if (spLoadPromise) return spLoadPromise
  spLoadPromise = new Promise<SpotifyIFrameApi>((resolve, reject) => {
    const w = window as WinWithSdk
    if (w.SpotifyIFrameApi) { resolve(w.SpotifyIFrameApi); return }
    const previous = w.onSpotifyIframeApiReady
    w.onSpotifyIframeApiReady = (api: SpotifyIFrameApi) => {
      previous?.(api)
      w.SpotifyIFrameApi = api
      resolve(api)
    }
    const tag = document.createElement('script')
    tag.src = 'https://open.spotify.com/embed/iframe-api/v1'
    tag.async = true
    tag.onerror = () => reject(new Error('Failed to load Spotify IFrame API script'))
    document.body.appendChild(tag)
  })
  return spLoadPromise
}

// ─── Hook API ──────────────────────────────────────────────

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

/**
 * Builds a unified player around the active source. Re-runs when
 * `source` changes; cleans up its previous wiring before wiring
 * the new one.
 */
export function useMediaController(
  source: ResolvedSource | null,
  opts:   MediaControllerOptions,
): MediaController {
  // Live UI state — re-render the parent on every change.
  const [isPlaying,   setIsPlaying]   = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration,    setDuration]    = useState(0)
  const [isLoading,   setIsLoading]   = useState(false)

  // Refs hold mutable internals that should NOT cause re-render.
  const ytPlayerRef   = useRef<YTPlayer | null>(null)
  const spControllerRef = useRef<SpotifyController | null>(null)
  // Increments on every source change. Async callbacks compare
  // the captured epoch against this ref; mismatch = drop the result.
  const epochRef = useRef(0)
  // Polling intervals for drivers that don't push time updates.
  const tickIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  // Track currently-active driver to know which player to act on
  // from imperative play()/pause()/seek().
  const activeDriverRef = useRef<'native' | 'youtube' | 'spotify' | null>(null)
  // Stable callback refs so the load effect can read latest opts
  // without re-running on every parent re-render.
  const onEndedRef = useRef(opts.onEnded)
  const onErrorRef = useRef(opts.onError)
  // v0.11.58 — errorMessages tracked via ref so locale-flips don't tear
  // down the whole player. The setter useEffect below keeps the ref
  // pointing at the latest object.
  const errorMessagesRef = useRef(opts.errorMessages)
  useEffect(() => { onEndedRef.current = opts.onEnded }, [opts.onEnded])
  useEffect(() => { onErrorRef.current = opts.onError }, [opts.onError])
  useEffect(() => { errorMessagesRef.current = opts.errorMessages }, [opts.errorMessages])

  // Latest values for callbacks that need to fire at fresh values.
  const hasInteractedRef = useRef(opts.hasUserInteracted)
  useEffect(() => { hasInteractedRef.current = opts.hasUserInteracted }, [opts.hasUserInteracted])

  // Helper: stop the live time-poller for non-native drivers.
  const stopTicker = useCallback(() => {
    if (tickIntervalRef.current !== null) {
      clearInterval(tickIntervalRef.current)
      tickIntervalRef.current = null
    }
  }, [])

  // Helper: start the live time-poller for YouTube/Spotify (250ms).
  // Native audio uses the browser's `timeupdate` event instead and
  // doesn't need polling.
  const startTicker = useCallback((reader: () => { time: number; duration: number }) => {
    stopTicker()
    tickIntervalRef.current = setInterval(() => {
      try {
        const { time, duration: d } = reader()
        if (!Number.isNaN(time))     setCurrentTime(time)
        if (!Number.isNaN(d) && d>0) setDuration(d)
      } catch { /* iframe gone; ignore */ }
    }, 250)
  }, [stopTicker])

  // ── Main effect: react to source changes ──────────────────────────
  // Re-runs whenever the active source's identity changes. We bump
  // the epoch, tear down whatever was running, and arrange the new
  // driver. Volume/mute updates use a SEPARATE effect below — they
  // shouldn't reload the track.
  useEffect(() => {
    const myEpoch = ++epochRef.current
    setIsPlaying(false)
    setCurrentTime(0)
    setDuration(0)
    stopTicker()

    // Pause whichever driver was previously active. We don't
    // destroy the YT/Spotify singletons — `loadVideoById` /
    // `loadUri` on the existing instance is cheaper and avoids
    // race conditions when the user clicks "next" rapidly.
    const audioEl = opts.audioRef.current
    if (audioEl) {
      audioEl.pause()
      audioEl.removeAttribute('src')
      audioEl.load()
    }
    if (ytPlayerRef.current) {
      try { ytPlayerRef.current.pauseVideo() } catch { /* */ }
    }
    if (spControllerRef.current) {
      try { spControllerRef.current.pause() } catch { /* */ }
    }

    if (!source) {
      activeDriverRef.current = null
      setIsLoading(false)
      return
    }

    activeDriverRef.current = source.driver

    // ── NATIVE driver (uploaded MP3 or Suno CDN) ────────────────
    if (source.driver === 'native') {
      const el = opts.audioRef.current
      if (!el) {
        // Element not mounted yet — extremely unlikely on a
        // sticky-bottom player, but guard anyway.
        onErrorRef.current(errorMessagesRef.current.notReady)
        return
      }
      const url = source.directAudioUrl
      if (!url) {
        // The parent is responsible for resolving signed URLs
        // for uploaded files before passing the source in. If
        // it didn't, we have nothing to play.
        onErrorRef.current(errorMessagesRef.current.noAudioUrl)
        return
      }
      setIsLoading(true)
      el.src = url
      el.load()
      // `ended` and `error` events are bound by a separate effect
      // below (because they don't depend on the source identity).
      // We just need to autoplay if appropriate.
      if (hasInteractedRef.current) {
        el.play().then(
          () => { if (epochRef.current === myEpoch) setIsPlaying(true) },
          () => { /* autoplay blocked or codec error; setPlaying stays false */ },
        )
      }
      setIsLoading(false)
      return
    }

    // ── YOUTUBE driver ─────────────────────────────────────────
    if (source.driver === 'youtube') {
      const mountEl = opts.youtubeMountRef.current
      if (!mountEl) {
        onErrorRef.current(errorMessagesRef.current.notReady)
        return
      }
      setIsLoading(true)
      void loadYouTubeApi().then((YT) => {
        if (epochRef.current !== myEpoch) return
        const existing = ytPlayerRef.current
        if (existing) {
          // Reuse — just load the new video.
          if (hasInteractedRef.current) existing.loadVideoById(source.youtubeVideoId)
          else existing.cueVideoById(source.youtubeVideoId)
          setIsLoading(false)
          startTicker(() => ({
            time:     existing.getCurrentTime(),
            duration: existing.getDuration(),
          }))
          return
        }
        // First-time creation.
        // The iframe MUST be created at the same dimensions as the visible
        // wrapper in ListeningMode (240×135 — see ListeningMode.tsx ytVisible
        // block). Pre-0.11.50 we used 640×360 here, on the theory that we'd
        // need crisp video on toggle-video-on; but YT.Player does NOT resize
        // its iframe to fit its parent after construction, so the visible
        // 240×135 slot displayed only the top-left corner of a 640×360 iframe
        // and the user saw a black frame.
        // YouTube's API also requires non-zero dimensions — a 1×1 mount
        // sometimes makes the player silently misbehave even when only audio
        // is needed.
        const player = new YT.Player(mountEl, {
          videoId: source.youtubeVideoId,
          width:  240,
          height: 135,
          playerVars: {
            // playsinline: required for iOS so the video doesn't
            // hijack the OS fullscreen player when started inline.
            playsinline:    1,
            modestbranding: 1,
            rel:            0,
            iv_load_policy: 3,
            disablekb:      1,
          },
          events: {
            onReady: (e) => {
              if (epochRef.current !== myEpoch) return
              ytPlayerRef.current = e.target
              // Match parent's volume/mute right away.
              try {
                e.target.setVolume(Math.round((opts.volume ?? 0.8) * 100))
                if (opts.muted) e.target.mute(); else e.target.unMute()
              } catch { /* */ }
              setIsLoading(false)
              if (hasInteractedRef.current) {
                try { e.target.playVideo() } catch { /* */ }
              }
              startTicker(() => ({
                time:     e.target.getCurrentTime(),
                duration: e.target.getDuration(),
              }))
            },
            onStateChange: (e) => {
              if (epochRef.current !== myEpoch) return
              // YT.PlayerState.ENDED = 0, PLAYING = 1, PAUSED = 2
              if (e.data === 0) {
                setIsPlaying(false)
                onEndedRef.current()
              } else if (e.data === 1) {
                setIsPlaying(true)
              } else if (e.data === 2) {
                setIsPlaying(false)
              }
            },
            onError: (e) => {
              if (epochRef.current !== myEpoch) return
              // v0.11.78 — clear isLoading defensively. YouTube can fire
              // onError BEFORE onReady (e.g. invalid videoId, embedding
              // disabled by the uploader, region block). The previous
              // handler only called onError + onEnded, leaving isLoading
              // stuck true if onReady never fired — which (combined with
              // the play button's old `disabled={... || isLoading}` and
              // its spinner icon) could lock the user into a perpetual
              // spinner state. We now reset isLoading here regardless of
              // whether onReady is going to fire later.
              setIsLoading(false)
              onErrorRef.current(errorMessagesRef.current.youtubeUnavailable)
              onEndedRef.current()
            },
          },
        })
        // The new YT.Player constructor returns the instance, but
        // it's not "ready" until onReady fires. Storing it now is
        // safe because we never act on it before onReady.
        ytPlayerRef.current = player
      }).catch(() => {
        if (epochRef.current !== myEpoch) return
        setIsLoading(false)
        onErrorRef.current(errorMessagesRef.current.youtubeLoadFailed)
        onEndedRef.current()
      })
      return
    }

    // ── SPOTIFY driver ─────────────────────────────────────────
    if (source.driver === 'spotify') {
      const mountEl = opts.spotifyMountRef.current
      if (!mountEl) {
        onErrorRef.current(errorMessagesRef.current.notReady)
        return
      }
      setIsLoading(true)
      void loadSpotifyApi().then((api) => {
        if (epochRef.current !== myEpoch) return
        const existing = spControllerRef.current
        if (existing) {
          // Reuse — just load the new track. Spotify's controller
          // emits a ready/playback_update flurry after loadUri.
          try { existing.loadUri(source.spotifyUri) } catch { /* */ }
          if (hasInteractedRef.current) {
            try { existing.resume() } catch { /* */ }
          }
          setIsLoading(false)
          startTicker(() => ({ time: 0, duration: 0 }))
          return
        }
        // Fresh controller creation. Spotify's API is callback-
        // based and the callback receives the controller when it's
        // ready.
        api.createController(
          mountEl,
          { uri: source.spotifyUri, width: '100%', height: 80 },
          (controller) => {
            if (epochRef.current !== myEpoch) {
              try { controller.destroy() } catch { /* */ }
              return
            }
            spControllerRef.current = controller
            setIsLoading(false)
            controller.addListener('playback_update', (e) => {
              if (epochRef.current !== myEpoch) return
              const d = e.data
              setCurrentTime(d.position / 1000)
              setDuration(d.duration   / 1000)
              setIsPlaying(!d.isPaused)
              // The Spotify embed for non-Premium visitors plays
              // a 30-second preview and then pauses at the END
              // of the duration. We detect "ended" by position >=
              // duration AND paused — slight epsilon to ride out
              // floating-point jitter.
              if (
                d.duration > 0 &&
                d.position >= d.duration - 250 &&
                d.isPaused
              ) {
                onEndedRef.current()
              }
            })
            controller.addListener('error', () => {
              if (epochRef.current !== myEpoch) return
              // v0.11.78 — clear isLoading defensively. Same rationale
              // as the YouTube onError reset above: a Spotify embed error
              // (track unavailable, market block, embed failure) used to
              // leave isLoading stuck true if it fired before the initial
              // playback_update.
              setIsLoading(false)
              onErrorRef.current(errorMessagesRef.current.spotifyUnavailable)
              onEndedRef.current()
            })
            if (hasInteractedRef.current) {
              try { controller.play() } catch { /* */ }
            }
          },
        )
      }).catch(() => {
        if (epochRef.current !== myEpoch) return
        setIsLoading(false)
        onErrorRef.current(errorMessagesRef.current.spotifyLoadFailed)
        onEndedRef.current()
      })
      return
    }
    // Exhaustive — never reached if ResolvedSource stays in sync.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  }, [source, opts.audioRef, opts.youtubeMountRef, opts.spotifyMountRef, opts.volume, opts.muted, startTicker, stopTicker])

  // ── Native <audio> event wiring ────────────────────────────
  // Only set up once: the listeners read latest state via refs
  // and don't need re-attaching on every source change.
  useEffect(() => {
    const el = opts.audioRef.current
    if (!el) return
    const onTime  = () => setCurrentTime(el.currentTime || 0)
    const onMeta  = () => setDuration(el.duration || 0)
    const onEnd   = () => { if (activeDriverRef.current === 'native') {
      setIsPlaying(false); onEndedRef.current()
    } }
    const onErr   = () => { if (activeDriverRef.current === 'native') {
      onErrorRef.current(errorMessagesRef.current.audioFileFailed); onEndedRef.current()
    } }
    const onPlayE = () => { if (activeDriverRef.current === 'native') setIsPlaying(true) }
    const onPauseE= () => { if (activeDriverRef.current === 'native') setIsPlaying(false) }
    el.addEventListener('timeupdate',     onTime)
    el.addEventListener('loadedmetadata', onMeta)
    el.addEventListener('ended',          onEnd)
    el.addEventListener('error',          onErr)
    el.addEventListener('play',           onPlayE)
    el.addEventListener('pause',          onPauseE)
    return () => {
      el.removeEventListener('timeupdate',     onTime)
      el.removeEventListener('loadedmetadata', onMeta)
      el.removeEventListener('ended',          onEnd)
      el.removeEventListener('error',          onErr)
      el.removeEventListener('play',           onPlayE)
      el.removeEventListener('pause',          onPauseE)
    }
  }, [opts.audioRef])

  // ── Volume / mute propagation ──────────────────────────────
  useEffect(() => {
    const el = opts.audioRef.current
    if (el) { el.volume = opts.volume; el.muted = opts.muted }
    const yt = ytPlayerRef.current
    if (yt) {
      try {
        yt.setVolume(Math.round(opts.volume * 100))
        if (opts.muted) yt.mute(); else yt.unMute()
      } catch { /* not ready yet, fine */ }
    }
    // Spotify embed exposes no volume API — silent no-op.
  }, [opts.volume, opts.muted, opts.audioRef])

  // ── Tear down on unmount ───────────────────────────────────
  useEffect(() => {
    const audioRef = opts.audioRef
    return () => {
      stopTicker()
      const el = audioRef.current
      if (el) { try { el.pause(); el.removeAttribute('src'); el.load() } catch { /* */ } }
      const yt = ytPlayerRef.current
      if (yt) { try { yt.destroy() } catch { /* */ } ; ytPlayerRef.current = null }
      const sp = spControllerRef.current
      if (sp) { try { sp.destroy() } catch { /* */ } ; spControllerRef.current = null }
    }
  }, [stopTicker, opts.audioRef])

  // ── Imperative controls returned to the parent ─────────────

  const play = useCallback(async (): Promise<boolean> => {
    const driver = activeDriverRef.current
    if (!driver) return false
    if (driver === 'native') {
      const el = opts.audioRef.current
      if (!el) return false
      try {
        await el.play()
        setIsPlaying(true)
        return true
      } catch {
        return false
      }
    }
    if (driver === 'youtube') {
      const yt = ytPlayerRef.current
      if (!yt) return false
      try { yt.playVideo(); return true } catch { return false }
    }
    if (driver === 'spotify') {
      const sp = spControllerRef.current
      if (!sp) return false
      try { sp.resume(); return true } catch {
        try { sp.play(); return true } catch { return false }
      }
    }
    return false
  }, [opts.audioRef])

  const pause = useCallback(() => {
    const driver = activeDriverRef.current
    if (driver === 'native') {
      const el = opts.audioRef.current
      if (el) el.pause()
    } else if (driver === 'youtube') {
      const yt = ytPlayerRef.current
      if (yt) { try { yt.pauseVideo() } catch { /* */ } }
    } else if (driver === 'spotify') {
      const sp = spControllerRef.current
      if (sp) { try { sp.pause() } catch { /* */ } }
    }
  }, [opts.audioRef])

  const seek = useCallback((seconds: number) => {
    const driver = activeDriverRef.current
    if (driver === 'native') {
      const el = opts.audioRef.current
      if (el) { el.currentTime = seconds; setCurrentTime(seconds) }
    } else if (driver === 'youtube') {
      const yt = ytPlayerRef.current
      if (yt) { try { yt.seekTo(seconds, true); setCurrentTime(seconds) } catch { /* */ } }
    } else if (driver === 'spotify') {
      const sp = spControllerRef.current
      if (sp) { try { sp.seek(seconds); setCurrentTime(seconds) } catch { /* */ } }
    }
  }, [opts.audioRef])

  return { play, pause, seek, isPlaying, currentTime, duration, isLoading }
}
