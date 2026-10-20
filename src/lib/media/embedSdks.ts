// ============================================================
// src/lib/media/embedSdks.ts  (v0.11.102 — C-10)
//
// The YouTube IFrame API and Spotify Embed API, as used by
// `useMediaController`: minimal local typings and the lazy,
// once-per-session script loaders. Moved verbatim out of
// `useMediaController.ts`. Behaviour lock:
// `src/test/media-controller.lock.test.tsx`.
// ============================================================

// ─── Minimal local typings for the third-party SDKs ────────
// We don't pull @types/youtube as a dep because it would bring
// global type pollution into the rest of the project. The
// surface we touch is small enough to type locally.

export interface YTPlayerEvent {
  data: number
  target: YTPlayer
}

export interface YTPlayer {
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

export interface YTApi {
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

export interface SpotifyController {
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

export interface SpotifyPlaybackData {
  isPaused: boolean
  isBuffering: boolean
  duration: number  // milliseconds
  position: number  // milliseconds
}

export interface SpotifyIFrameApi {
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
export function loadYouTubeApi(): Promise<YTApi> {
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
export function loadSpotifyApi(): Promise<SpotifyIFrameApi> {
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
