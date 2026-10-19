// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
/**
 * src/test/mini-player-dock.render.test.tsx  (v0.11.95 — song page S-5)
 *
 * The phone mini player docked to the bottom of the song page
 * (`<MiniPlayerDock>` inside `<SongPlayer dock>`). Pins: it appears only
 * after the first play AND once the real player has left through the top
 * of the screen; it drives the same <audio>; "back" scrolls to the real
 * player; close hides it until the next play; never for iframe sources
 * or without the `dock` prop; `playing` follows outside play / pause.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'

vi.mock('@/lib/sb/client', () => ({ createClient: () => ({}) }))
vi.mock('@/lib/playCount', () => ({ recordSongPlay: vi.fn(), sessionStorageOrNull: () => null }))
vi.mock('@/i18n/I18nProvider', () => {
  const templates: Record<string, string> = {
    'player.dock_aria': 'dock {title}',
    'player.audio_aria': 'player {title}',
    'player.time_aria': '{current} / {total}',
  }
  return { useTranslation: () => ({ t: (k: string) => templates[k] ?? k, locale: 'he' }) }
})

import { SongPlayer } from '@/c/sng/SongPlayer'
import { formatDuration } from '@/lib/utils'

type IOCallback = (entries: Partial<IntersectionObserverEntry>[]) => void
let observers: { cb: IOCallback; el?: Element; disconnected: boolean }[] = []

class FakeIO {
  private rec: { cb: IOCallback; el?: Element; disconnected: boolean }
  constructor(cb: IOCallback) {
    this.rec = { cb, disconnected: false }
    observers.push(this.rec)
  }
  observe(el: Element) { this.rec.el = el }
  disconnect() { this.rec.disconnected = true }
  unobserve() {}
  takeRecords() { return [] }
}

/** Move the real player relative to the viewport. */
function playerAt(where: 'above' | 'visible' | 'below') {
  const live = observers.filter((o) => !o.disconnected)
  act(() => {
    for (const o of live) {
      o.cb([{
        isIntersecting: where === 'visible',
        boundingClientRect: { top: where === 'above' ? -400 : where === 'below' ? 900 : 10 } as DOMRect,
      }])
    }
  })
}

const audio = () => document.querySelector('audio') as HTMLAudioElement
const dock = () => screen.queryByRole('region', { name: 'dock שיר' })

function renderPlayer(props: Partial<React.ComponentProps<typeof SongPlayer>> = {}) {
  return render(<SongPlayer audioUrl="https://cdn.test/a.mp3" title="שיר" songId="s1" dock {...props} />)
}

describe('<SongPlayer dock> — phone mini player (S-5)', () => {
  beforeEach(() => {
    observers = []
    vi.stubGlobal('IntersectionObserver', FakeIO)
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(function (this: HTMLMediaElement) {
      this.dispatchEvent(new Event('play'))
      return Promise.resolve()
    })
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(function (this: HTMLMediaElement) {
      this.dispatchEvent(new Event('pause'))
    })
    Element.prototype.scrollIntoView = vi.fn()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('stays hidden before the first play, even when scrolled past', () => {
    renderPlayer()
    playerAt('above')
    expect(dock()).toBeNull()
  })

  it('appears after play once the player is above the screen; hides when it is back', () => {
    renderPlayer()
    act(() => { audio().dispatchEvent(new Event('play')) })
    expect(dock()).toBeNull()
    playerAt('above')
    const d = dock()!
    expect(d).toBeTruthy()
    expect(d.className).toContain('lg:hidden')
    expect(d.className).toContain('fixed')
    // Portaled straight into <body>.
    expect(d.parentElement).toBe(document.body)
    expect(d.textContent).toContain('שיר')
    playerAt('visible')
    expect(dock()).toBeNull()
  })

  it('does not appear when the player is below the screen (not scrolled past)', () => {
    renderPlayer()
    act(() => { audio().dispatchEvent(new Event('play')) })
    playerAt('below')
    expect(dock()).toBeNull()
  })

  it('its play / pause button drives the same <audio>', () => {
    renderPlayer()
    act(() => { audio().dispatchEvent(new Event('play')) })
    playerAt('above')
    const pause = screen.getAllByRole('button', { name: 'player.pause_aria' })
    expect(pause).toHaveLength(2)
    fireEvent.click(pause[1])
    expect(HTMLMediaElement.prototype.pause).toHaveBeenCalledTimes(1)
    // Both buttons now offer "play".
    expect(screen.getAllByRole('button', { name: 'player.play_aria' })).toHaveLength(2)
    fireEvent.click(screen.getAllByRole('button', { name: 'player.play_aria' })[1])
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
  })

  it('shows progress and time from the audio element', () => {
    renderPlayer()
    const el = audio()
    Object.defineProperty(el, 'duration', { value: 200, configurable: true })
    Object.defineProperty(el, 'currentTime', { value: 50, configurable: true, writable: true })
    act(() => {
      el.dispatchEvent(new Event('loadedmetadata'))
      el.dispatchEvent(new Event('timeupdate'))
      el.dispatchEvent(new Event('play'))
    })
    playerAt('above')
    expect(screen.getByTestId('dock-progress').style.width).toBe('25%')
    expect(dock()!.textContent).toContain('0:50 / 3:20')
  })

  it('"back" scrolls the real player into view and focuses it', () => {
    renderPlayer()
    act(() => { audio().dispatchEvent(new Event('play')) })
    playerAt('above')
    fireEvent.click(screen.getByRole('button', { name: 'player.dock_back' }))
    const region = screen.getByRole('region', { name: 'player שיר' })
    expect(region.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' })
    expect(document.activeElement).toBe(region)
  })

  it('close hides it until the next play', () => {
    renderPlayer()
    act(() => { audio().dispatchEvent(new Event('play')) })
    playerAt('above')
    fireEvent.click(screen.getByRole('button', { name: 'player.dock_close' }))
    expect(dock()).toBeNull()
    act(() => { audio().dispatchEvent(new Event('pause')) })
    act(() => { audio().dispatchEvent(new Event('play')) })
    expect(dock()).toBeTruthy()
  })

  it('outside pause (lock screen) updates the main button', () => {
    renderPlayer()
    act(() => { audio().dispatchEvent(new Event('play')) })
    expect(screen.getByRole('button', { name: 'player.pause_aria' })).toBeTruthy()
    act(() => { audio().dispatchEvent(new Event('pause')) })
    expect(screen.getByRole('button', { name: 'player.play_aria' })).toBeTruthy()
  })

  it.each([
    ['YouTube', { youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' }],
    ['Spotify', { spotifyUrl: 'https://open.spotify.com/track/abc' }],
    ['Suno embed', { sunoEmbedUrl: 'https://suno.com/embed/0b7a1c2d-3e4f-4a5b-8c6d-7e8f9a0b1c2d' }],
    ['nothing to play (lyrics only)', {}],
  ])('v0.11.95 — who can\'t use it never sees it: %s', (_name, props) => {
    renderPlayer({ audioUrl: null, ...props })
    expect(document.querySelector('audio')).toBeNull()
    playerAt('above')
    expect(dock()).toBeNull()
    expect(screen.queryByRole('button', { name: 'player.dock_back' })).toBeNull()
  })

  it('never without the dock prop, and never for iframe-only sources', () => {
    const { unmount } = renderPlayer({ dock: false })
    act(() => { audio().dispatchEvent(new Event('play')) })
    playerAt('above')
    expect(dock()).toBeNull()
    unmount()

    renderPlayer({ audioUrl: null, spotifyUrl: 'https://open.spotify.com/track/abc' })
    expect(document.querySelector('audio')).toBeNull()
    playerAt('above')
    expect(dock()).toBeNull()
  })

  it('works (stays hidden) where IntersectionObserver is missing', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    renderPlayer()
    act(() => { audio().dispatchEvent(new Event('play')) })
    expect(dock()).toBeNull()
  })

  it('reads a duration that loaded before hydration (no loadedmetadata event)', () => {
    const rs = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'readyState')
    const du = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'duration')
    Object.defineProperty(HTMLMediaElement.prototype, 'readyState', { get: () => 1, configurable: true })
    Object.defineProperty(HTMLMediaElement.prototype, 'duration', { get: () => 185.4, configurable: true })
    try {
      renderPlayer()
      expect(screen.getByText('3:05')).toBeTruthy()
    } finally {
      if (rs) Object.defineProperty(HTMLMediaElement.prototype, 'readyState', rs)
      if (du) Object.defineProperty(HTMLMediaElement.prototype, 'duration', du)
    }
  })
})

describe('formatDuration (v0.11.95)', () => {
  it('shows whole seconds and treats unknown lengths as --:--', () => {
    expect(formatDuration(2.200753)).toBe('0:02')
    expect(formatDuration(59.99)).toBe('0:59')
    expect(formatDuration(185.4)).toBe('3:05')
    expect(formatDuration(3600)).toBe('60:00')
    expect(formatDuration(0)).toBe('--:--')
    expect(formatDuration(null)).toBe('--:--')
    expect(formatDuration(Infinity)).toBe('--:--')
    expect(formatDuration(NaN)).toBe('--:--')
  })
})
