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
import { loadSpotifyApi, loadYouTubeApi, type SpotifyController, type YTPlayer } from './embedSdks'
import type { MediaController, MediaControllerOptions } from './mediaControllerTypes'
import { pauseDriver, playDriver, seekDriver } from './mediaDrivers'

export type { MediaController, MediaControllerOptions } from './mediaControllerTypes'

// v0.11.102 (C-10): the SDK typings + loaders live in `./embedSdks`,
// the public types in `./mediaControllerTypes`, and the per-driver
// play / pause / seek in `./mediaDrivers`.

// ─── Hook API ──────────────────────────────────────────────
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
  // eslint-disable-next-line react-hooks/immutability -- writes go to the <audio> element behind a ref passed in `opts` (DOM, not React state); the rule reads it as an immutable prop (v0.11.139, QA-1)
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
      // eslint-disable-next-line react-hooks/immutability -- writes go to the <audio> element behind a ref passed in `opts` (DOM, not React state); the rule reads it as an immutable prop (v0.11.139, QA-1)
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
            onError: () => {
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
  // eslint-disable-next-line react-hooks/immutability -- writes go to the <audio> element behind a ref passed in `opts` (DOM, not React state); the rule reads it as an immutable prop (v0.11.139, QA-1)
  useEffect(() => {
    const el = opts.audioRef.current
    // eslint-disable-next-line react-hooks/immutability -- writes go to the <audio> element behind a ref passed in `opts` (DOM, not React state); the rule reads it as an immutable prop (v0.11.139, QA-1)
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

  const handles = () => ({ audio: opts.audioRef.current, yt: ytPlayerRef.current, sp: spControllerRef.current })

  const play = useCallback(async (): Promise<boolean> => {
    const driver = activeDriverRef.current
    const ok = await playDriver(driver, handles())
    if (ok && driver === 'native') setIsPlaying(true)
    return ok
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.audioRef])

  const pause = useCallback(() => {
    pauseDriver(activeDriverRef.current, handles())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.audioRef])

  const seek = useCallback((seconds: number) => {
    if (seekDriver(activeDriverRef.current, handles(), seconds)) setCurrentTime(seconds)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.audioRef])

  return { play, pause, seek, isPlaying, currentTime, duration, isLoading }
}
