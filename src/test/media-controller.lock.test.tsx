/**
 * src/test/media-controller.lock.test.tsx  (v0.11.102 — C-10 behaviour lock)
 *
 * Written BEFORE splitting `src/lib/media/useMediaController.ts` (709
 * lines) and run unchanged after. Drives the hook with a fake <audio>,
 * a fake `window.YT` and a fake `window.SpotifyIFrameApi`:
 *   - native: load, autoplay only after the user interacted, ended /
 *     error events, play / pause / seek;
 *   - YouTube: player created once then reused (load vs cue by the
 *     interaction gate), volume on ready, state changes, error;
 *   - Spotify: controller created once then reused, playback_update →
 *     time / playing / ended, error;
 *   - volume / mute propagation, unmount teardown, null source.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import type { ResolvedSource } from '@/lib/media/resolveSource'
import type { SongWithProfile } from '@/t/database'

// ─── Fakes ─────────────────────────────────────────────────
type Handler = (e: { data: number; target: unknown }) => void
const yt = vi.hoisted(() => ({
  created: 0,
  events: {} as Record<string, (e: { data: number; target: unknown }) => void>,
  player: null as null | Record<string, ReturnType<typeof vi.fn>> & { time: number; dur: number },
}))
const sp = vi.hoisted(() => ({
  created: 0,
  listeners: {} as Record<string, (e: { data: unknown }) => void>,
  controller: null as null | Record<string, ReturnType<typeof vi.fn>>,
}))

function makeYtPlayer() {
  const p = {
    time: 12, dur: 200,
    loadVideoById: vi.fn(), cueVideoById: vi.fn(), playVideo: vi.fn(), pauseVideo: vi.fn(),
    seekTo: vi.fn(), setVolume: vi.fn(), mute: vi.fn(), unMute: vi.fn(), destroy: vi.fn(),
    addEventListener: vi.fn(), removeEventListener: vi.fn(),
    getCurrentTime: vi.fn(() => p.time), getDuration: vi.fn(() => p.dur),
  }
  return p
}

function installSdks() {
  const w = window as unknown as Record<string, unknown>
  w.YT = {
    PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 },
    Player: function (_el: unknown, opts: { events: Record<string, Handler> }) {
      yt.created++
      const p = makeYtPlayer()
      yt.player = p as never
      yt.events = opts.events as never
      return p
    },
  }
  w.SpotifyIFrameApi = {
    createController(_el: unknown, _o: unknown, cb: (c: unknown) => void) {
      sp.created++
      const c = {
        loadUri: vi.fn(), play: vi.fn(), resume: vi.fn(), togglePlay: vi.fn(), pause: vi.fn(),
        seek: vi.fn(), destroy: vi.fn(),
        addListener: vi.fn((ev: string, fn: (e: { data: unknown }) => void) => { sp.listeners[ev] = fn }),
        removeListener: vi.fn(),
      }
      sp.controller = c as never
      cb(c)
    },
  }
}
installSdks()

import { useMediaController, type MediaControllerOptions } from '@/lib/media/useMediaController'

const song = { id: 's1' } as unknown as SongWithProfile
const native = (url = 'https://cdn/a.mp3'): ResolvedSource => ({ driver: 'native', song, sourceLabel: 'Suno' as never, directAudioUrl: url })
const youtube = (id = 'vid1'): ResolvedSource => ({ driver: 'youtube', song, sourceLabel: 'YouTube', youtubeVideoId: id })
const spotify = (uri = 'spotify:track:1'): ResolvedSource => ({ driver: 'spotify', song, sourceLabel: 'Spotify', spotifyUri: uri })

const errorMessages = {
  notReady: 'notReady', noAudioUrl: 'noAudioUrl', youtubeUnavailable: 'ytUnavailable',
  youtubeLoadFailed: 'ytLoadFailed', spotifyUnavailable: 'spUnavailable', spotifyLoadFailed: 'spLoadFailed',
  audioFileFailed: 'audioFailed',
}

function fakeAudio() {
  const el = document.createElement('audio')
  let paused = true
  el.play = vi.fn(() => { paused = false; return Promise.resolve() })
  el.pause = vi.fn(() => { paused = true })
  el.load = vi.fn()
  Object.defineProperty(el, 'paused', { get: () => paused, configurable: true })
  return el
}

function setup(initial: ResolvedSource | null, over: Partial<MediaControllerOptions> = {}) {
  const audio = fakeAudio()
  const opts: MediaControllerOptions = {
    audioRef: { current: audio },
    youtubeMountRef: { current: document.createElement('div') },
    spotifyMountRef: { current: document.createElement('div') },
    onEnded: vi.fn(),
    onError: vi.fn(),
    errorMessages,
    volume: 0.5,
    muted: false,
    hasUserInteracted: false,
    ...over,
  }
  const hook = renderHook(
    ({ src, o }: { src: ResolvedSource | null; o: MediaControllerOptions }) => useMediaController(src, o),
    { initialProps: { src: initial, o: opts } },
  )
  return { ...hook, audio, opts }
}

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve() })

beforeEach(() => {
  yt.events = {}
  sp.listeners = {}
})

describe('native driver', () => {
  it('loads the URL; no autoplay before the user interacted', async () => {
    const { audio, result } = setup(native())
    await flush()
    expect(audio.getAttribute('src')).toBe('https://cdn/a.mp3')
    expect(audio.load).toHaveBeenCalled()
    expect(audio.play).not.toHaveBeenCalled()
    expect(result.current.isPlaying).toBe(false)
    expect(result.current.isLoading).toBe(false)
  })

  it('autoplays after interaction and reports playing', async () => {
    const { audio, result } = setup(native(), { hasUserInteracted: true })
    await flush()
    expect(audio.play).toHaveBeenCalled()
    expect(result.current.isPlaying).toBe(true)
  })

  it('no URL → noAudioUrl error', async () => {
    const onError = vi.fn()
    setup({ driver: 'native', song, sourceLabel: 'Suno' as never }, { onError })
    await flush()
    expect(onError).toHaveBeenCalledWith('noAudioUrl')
  })

  it('no audio element → notReady', async () => {
    const onError = vi.fn()
    setup(native(), { onError, audioRef: { current: null } })
    await flush()
    expect(onError).toHaveBeenCalledWith('notReady')
  })

  it('ended / error / time events from the element', async () => {
    const { audio, opts, result } = setup(native())
    await flush()
    Object.defineProperty(audio, 'currentTime', { value: 33, configurable: true, writable: true })
    Object.defineProperty(audio, 'duration', { value: 180, configurable: true })
    act(() => { audio.dispatchEvent(new Event('timeupdate')); audio.dispatchEvent(new Event('loadedmetadata')) })
    expect(result.current.currentTime).toBe(33)
    expect(result.current.duration).toBe(180)
    act(() => { audio.dispatchEvent(new Event('play')) })
    expect(result.current.isPlaying).toBe(true)
    act(() => { audio.dispatchEvent(new Event('ended')) })
    expect(result.current.isPlaying).toBe(false)
    expect(opts.onEnded).toHaveBeenCalledTimes(1)
    act(() => { audio.dispatchEvent(new Event('error')) })
    expect(opts.onError).toHaveBeenCalledWith('audioFailed')
    expect(opts.onEnded).toHaveBeenCalledTimes(2)
  })

  it('play / pause / seek act on the element', async () => {
    const { audio, result } = setup(native())
    await flush()
    let ok = false
    await act(async () => { ok = await result.current.play() })
    expect(ok).toBe(true)
    expect(result.current.isPlaying).toBe(true)
    act(() => result.current.pause())
    expect(audio.pause).toHaveBeenCalled()
    act(() => result.current.seek(42))
    expect(audio.currentTime).toBe(42)
    expect(result.current.currentTime).toBe(42)
  })

  it('a rejected play() resolves false', async () => {
    const { audio, result } = setup(native())
    await flush()
    audio.play = vi.fn(() => Promise.reject(new Error('blocked')))
    let ok = true
    await act(async () => { ok = await result.current.play() })
    expect(ok).toBe(false)
  })
})

describe('YouTube driver', () => {
  it('creates the player once, sets volume on ready, then reuses it (cue vs load)', async () => {
    const before = yt.created
    const { rerender, opts, result } = setup(youtube('a'))
    await flush()
    expect(yt.created).toBe(before + 1)
    expect(result.current.isLoading).toBe(true)
    const player = yt.player!
    act(() => { yt.events.onReady({ data: 0, target: player }) })
    expect(player.setVolume).toHaveBeenCalledWith(50)
    expect(player.unMute).toHaveBeenCalled()
    expect(player.playVideo).not.toHaveBeenCalled()
    expect(result.current.isLoading).toBe(false)

    rerender({ src: youtube('b'), o: opts })
    await flush()
    expect(yt.created).toBe(before + 1)
    expect(player.cueVideoById).toHaveBeenCalledWith('b')
    expect(player.pauseVideo).toHaveBeenCalled()

    rerender({ src: youtube('c'), o: { ...opts, hasUserInteracted: true } })
    await flush()
    expect(player.loadVideoById).toHaveBeenCalledWith('c')
  })

  it('state changes, error, and the imperative controls', async () => {
    const { opts, result } = setup(youtube('x'))
    await flush()
    // Each hook instance creates its own player (the ref is per hook).
    const player = yt.player!
    act(() => yt.events.onStateChange({ data: 1, target: player }))
    expect(result.current.isPlaying).toBe(true)
    act(() => yt.events.onStateChange({ data: 2, target: player }))
    expect(result.current.isPlaying).toBe(false)
    act(() => yt.events.onStateChange({ data: 0, target: player }))
    expect(opts.onEnded).toHaveBeenCalledTimes(1)
    act(() => yt.events.onError({ data: 150, target: player }))
    expect(opts.onError).toHaveBeenCalledWith('ytUnavailable')
    expect(opts.onEnded).toHaveBeenCalledTimes(2)
    expect(result.current.isLoading).toBe(false)
    let ok = false
    await act(async () => { ok = await result.current.play() })
    expect(ok).toBe(true)
    expect(player.playVideo).toHaveBeenCalled()
    act(() => result.current.pause())
    expect(player.pauseVideo).toHaveBeenCalled()
    act(() => result.current.seek(70))
    expect(player.seekTo).toHaveBeenCalledWith(70, true)
    expect(result.current.currentTime).toBe(70)
  })
})

describe('Spotify driver', () => {
  it('creates the controller once, maps playback_update, detects the end, then reuses it', async () => {
    const before = sp.created
    const { rerender, opts, result } = setup(spotify('spotify:track:1'))
    await flush()
    expect(sp.created).toBe(before + 1)
    const controller = sp.controller!
    act(() => sp.listeners.playback_update({ data: { isPaused: false, isBuffering: false, duration: 30000, position: 5000 } }))
    expect(result.current.currentTime).toBe(5)
    expect(result.current.duration).toBe(30)
    expect(result.current.isPlaying).toBe(true)
    act(() => sp.listeners.playback_update({ data: { isPaused: true, isBuffering: false, duration: 30000, position: 29900 } }))
    expect(opts.onEnded).toHaveBeenCalledTimes(1)
    act(() => sp.listeners.error({ data: {} }))
    expect(opts.onError).toHaveBeenCalledWith('spUnavailable')
    rerender({ src: spotify('spotify:track:2'), o: { ...opts, hasUserInteracted: true } })
    await flush()
    expect(sp.created).toBe(before + 1)
    expect(controller.loadUri).toHaveBeenCalledWith('spotify:track:2')
    expect(controller.resume).toHaveBeenCalled()

    act(() => result.current.pause())
    expect(controller.pause).toHaveBeenCalled()
    act(() => result.current.seek(9))
    expect(controller.seek).toHaveBeenCalledWith(9)
    expect(result.current.currentTime).toBe(9)
    let ok = false
    await act(async () => { ok = await result.current.play() })
    expect(ok).toBe(true)
  })
})

describe('shared behaviour', () => {
  it('volume / mute reach the audio element', async () => {
    const { audio, rerender, opts } = setup(native())
    await flush()
    rerender({ src: native(), o: { ...opts, volume: 0.25, muted: true } })
    expect(audio.volume).toBe(0.25)
    expect(audio.muted).toBe(true)
  })

  it('null source: nothing active, play resolves false', async () => {
    const { result } = setup(null)
    await flush()
    let ok = true
    await act(async () => { ok = await result.current.play() })
    expect(ok).toBe(false)
    expect(result.current.isLoading).toBe(false)
  })

  it('unmount stops the audio and destroys the embed players', async () => {
    const { audio, unmount, rerender, opts } = setup(youtube('u'))
    await flush()
    rerender({ src: spotify('spotify:track:9'), o: opts })
    await flush()
    const player = yt.player!
    const controller = sp.controller!
    unmount()
    expect(audio.pause).toHaveBeenCalled()
    expect(player.destroy).toHaveBeenCalled()
    expect(controller.destroy).toHaveBeenCalled()
  })
})
