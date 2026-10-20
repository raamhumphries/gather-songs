/**
 * src/test/version-compare.render.test.tsx  (v0.11.99 — song page S-4, design ב׳)
 *
 * The A/B compare player:
 *   - two <audio> elements, side A shown first;
 *   - switching while playing pauses A and plays B from the same second;
 *   - switching while paused moves the position but doesn't start B;
 *   - a select navigates to the new pair (`?a=&b=`), and neither select
 *     offers the version already chosen on the other side.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, within } from '@testing-library/react'

const mocks = vi.hoisted(() => ({ replace: vi.fn() }))

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: mocks.replace }) }))
vi.mock('@/i18n/I18nProvider', () => ({
  useTranslation: () => ({ t: (key: string) => (key === 'compare.playing_now' ? 'מתנגנת: {title}' : key), locale: 'he' }),
}))
vi.mock('@/lib/waveform', () => ({ WAVEFORM_BARS: 8, useWaveformPeaks: () => null }))

import { VersionCompare } from '@/c/sng/compare/VersionCompare'

const options = [
  { id: 'original', title: 'הגרסה המקורית' },
  { id: 'v1', title: 'אקוסטית' },
  { id: 'v2', title: 'רמיקס' },
]
const sideA = { id: 'original', title: 'הגרסה המקורית', meta: 'המקור', url: 'https://signed/a.mp3' }
const sideB = { id: 'v1', title: 'אקוסטית', meta: 'אקוסטית · 03/2026', url: 'https://signed/b.mp3' }

/** happy-dom audio: make play/pause/paused/duration observable. */
function fakeMedia(el: HTMLAudioElement, duration: number) {
  let paused = true
  Object.defineProperty(el, 'paused', { configurable: true, get: () => paused })
  Object.defineProperty(el, 'duration', { configurable: true, get: () => duration })
  Object.defineProperty(el, 'readyState', { configurable: true, get: () => 4 })
  let time = 0
  Object.defineProperty(el, 'currentTime', { configurable: true, get: () => time, set: (v: number) => { time = v } })
  el.play = vi.fn(() => { paused = false; el.dispatchEvent(new Event('play')); return Promise.resolve() })
  el.pause = vi.fn(() => { paused = true; el.dispatchEvent(new Event('pause')) })
}

function setup() {
  const view = render(<VersionCompare basePath="/songs/s1/compare" options={options} a={sideA} b={sideB} />)
  const [a, b] = Array.from(view.container.querySelectorAll('audio'))
  fakeMedia(a, 185)
  fakeMedia(b, 120)
  return { ...view, a, b }
}

describe('VersionCompare', () => {
  beforeEach(() => mocks.replace.mockReset())

  it('loads both sides and starts on A', () => {
    const { a, b } = setup()
    expect(a.getAttribute('src')).toBe('https://signed/a.mp3')
    expect(b.getAttribute('src')).toBe('https://signed/b.mp3')
    expect(screen.getByTestId('compare-switch-a').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByTestId('compare-switch-b').getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByTestId('compare-now').textContent).toContain('הגרסה המקורית')
  })

  it('switching while playing carries on from the same second in B', () => {
    const { a, b } = setup()
    fireEvent.click(screen.getByTestId('compare-play'))
    expect(a.play).toHaveBeenCalled()
    a.currentTime = 72
    fireEvent.click(screen.getByTestId('compare-switch-b'))
    expect(a.pause).toHaveBeenCalled()
    expect(b.currentTime).toBe(72)
    expect(b.play).toHaveBeenCalled()
    expect(screen.getByTestId('compare-switch-b').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByTestId('compare-now').textContent).toContain('אקוסטית')
    expect(screen.getByTestId('compare-play').getAttribute('aria-label')).toBe('player.pause_aria')
  })

  it('a shorter B starts just before its end, not past it', () => {
    const { a, b } = setup()
    a.currentTime = 150
    fireEvent.click(screen.getByTestId('compare-switch-b'))
    expect(b.currentTime).toBe(119.75)
  })

  it('switching while paused moves the position without playing', () => {
    const { a, b } = setup()
    a.currentTime = 30
    fireEvent.click(screen.getByTestId('compare-switch-b'))
    expect(b.currentTime).toBe(30)
    expect(b.play).not.toHaveBeenCalled()
    expect(screen.getByTestId('compare-play').getAttribute('aria-label')).toBe('player.play_aria')
    // And back to A from B's second.
    b.currentTime = 41
    fireEvent.click(screen.getByTestId('compare-switch-a'))
    expect(a.currentTime).toBe(41)
  })

  it('a select navigates to the new pair; the other side is not offered', () => {
    setup()
    const selectB = screen.getByTestId('compare-select-b')
    const offered = within(selectB).getAllByRole('option').map((o) => o.getAttribute('value'))
    expect(offered).toEqual(['v1', 'v2'])
    fireEvent.change(selectB, { target: { value: 'v2' } })
    expect(mocks.replace).toHaveBeenCalledWith('/songs/s1/compare?a=original&b=v2', { scroll: false })
  })
})
