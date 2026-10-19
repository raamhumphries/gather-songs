// @vitest-environment-options {"settings":{"disableIframePageLoading":true}}
/**
 * src/test/player-waveform.test.tsx  (v0.11.96 — song page S-8)
 *
 * `src/lib/waveform.ts` (peaks, decoding after the first play, fail-soft)
 * and the waveform timeline in `<SongPlayer>`.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, waitFor } from '@testing-library/react'

vi.mock('@/lib/sb/client', () => ({ createClient: () => ({}) }))
vi.mock('@/lib/playCount', () => ({ recordSongPlay: vi.fn(), sessionStorageOrNull: () => null }))
vi.mock('@/i18n/I18nProvider', () => ({ useTranslation: () => ({ t: (k: string) => k, locale: 'he' }) }))

import { computePeaks, loadPeaks, clearWaveformCache, WAVEFORM_BARS } from '@/lib/waveform'
import { PlayerWaveform } from '@/c/sng/PlayerWaveform'
import { SongPlayer } from '@/c/sng/SongPlayer'

const samples = Float32Array.from({ length: 800 }, (_, i) => (i < 400 ? 0.25 : -0.5) * ((i % 2) ? 1 : 0.5))

function stubAudio(opts: { ok?: boolean; bytes?: number; contentLength?: number; ctor?: boolean } = {}) {
  const fetchMock = vi.fn(async () => ({
    ok: opts.ok ?? true,
    headers: { get: () => (opts.contentLength !== undefined ? String(opts.contentLength) : null) },
    arrayBuffer: async () => new ArrayBuffer(opts.bytes ?? 16),
  }))
  vi.stubGlobal('fetch', fetchMock)
  const decode = vi.fn(async () => ({ getChannelData: () => samples }))
  const ctor = vi.fn(function () { return { decodeAudioData: decode } })
  vi.stubGlobal('OfflineAudioContext', opts.ctor === false ? undefined : ctor)
  return { fetchMock, decode, ctor }
}

beforeEach(() => clearWaveformCache())
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('computePeaks', () => {
  it('one peak per bar, the loudest scaled to 1', () => {
    expect(computePeaks(samples, 2)).toEqual([0.5, 1])
    expect(computePeaks(Float32Array.from([0, 0, 0, 0]), 2)).toEqual([0, 0])
    expect(computePeaks(new Float32Array(0), 3)).toEqual([0, 0, 0])
    expect(computePeaks(samples, 0)).toEqual([])
  })

  it('more bars than samples still fills every bar', () => {
    expect(computePeaks(Float32Array.from([1, -0.5]), 4)).toHaveLength(4)
  })
})

describe('loadPeaks', () => {
  it('decodes mono at 8 kHz and caches by file (signed query ignored)', async () => {
    const { fetchMock, ctor } = stubAudio()
    const peaks = await loadPeaks('https://cdn.test/a.mp3?token=1', 2)
    expect(peaks).toEqual([0.5, 1])
    expect(ctor).toHaveBeenCalledWith(1, 8000, 8000)
    expect(await loadPeaks('https://cdn.test/a.mp3?token=2', 2)).toEqual([0.5, 1])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('fails soft: no OfflineAudioContext, HTTP error, too big, decode error', async () => {
    stubAudio({ ctor: false })
    expect(await loadPeaks('https://cdn.test/1.mp3')).toBeNull()
    stubAudio({ ok: false })
    expect(await loadPeaks('https://cdn.test/2.mp3')).toBeNull()
    stubAudio({ contentLength: 30 * 1024 * 1024 })
    expect(await loadPeaks('https://cdn.test/3.mp3')).toBeNull()
    const { decode } = stubAudio()
    decode.mockRejectedValueOnce(new Error('bad'))
    expect(await loadPeaks('https://cdn.test/4.mp3')).toBeNull()
  })
})

describe('<PlayerWaveform>', () => {
  it('flat bars until peaks; the played share is cyan; LTR', () => {
    const { rerender } = render(<PlayerWaveform peaks={null} progress={0.5}><input type="range" aria-label="pos" /></PlayerWaveform>)
    const box = screen.getByTestId('player-waveform')
    expect(box.getAttribute('dir')).toBe('ltr')
    expect(box.getAttribute('data-real')).toBe('false')
    const bars = () => Array.from(box.querySelectorAll('span'))
    expect(bars()).toHaveLength(WAVEFORM_BARS)
    expect(bars().filter((b) => b.className.includes('bg-cyan-400'))).toHaveLength(WAVEFORM_BARS / 2)
    rerender(<PlayerWaveform peaks={[0, 0.5, 1, 0.25]} progress={0.25}><input type="range" aria-label="pos" /></PlayerWaveform>)
    expect(box.getAttribute('data-real')).toBe('true')
    expect(bars().map((b) => b.style.height)).toEqual(['8%', '50%', '100%', '25%'])
    expect(bars().map((b) => b.className.includes('bg-cyan-400'))).toEqual([true, false, false, false])
    expect(screen.getByLabelText('pos')).toBeTruthy()
  })
})

describe('<SongPlayer> waveform', () => {
  it('nothing is downloaded before play; after play the real waveform appears', async () => {
    const { fetchMock } = stubAudio()
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve())
    render(<SongPlayer audioUrl="https://cdn.test/song.mp3?sig=1" title="שיר" />)
    expect(screen.getByTestId('player-waveform').getAttribute('data-real')).toBe('false')
    expect(fetchMock).not.toHaveBeenCalled()
    // The seek slider is still the accessible control.
    const slider = screen.getByLabelText('player.position_aria') as HTMLInputElement
    expect(slider.type).toBe('range')
    act(() => { document.querySelector('audio')!.dispatchEvent(new Event('play')) })
    await waitFor(() => expect(screen.getByTestId('player-waveform').getAttribute('data-real')).toBe('true'))
    expect(fetchMock).toHaveBeenCalledWith('https://cdn.test/song.mp3?sig=1')
  })

  it('no waveform for iframe sources', () => {
    render(<SongPlayer spotifyUrl="https://open.spotify.com/track/abc" title="שיר" />)
    expect(screen.queryByTestId('player-waveform')).toBeNull()
  })
})
