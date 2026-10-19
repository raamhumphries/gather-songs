'use client'

import { useEffect, useState } from 'react'

/**
 * src/lib/waveform.ts  (v0.11.96 — song page S-8)
 *
 * A real waveform for the native player, in place of the plain progress
 * bar. The audio is decoded in the browser only AFTER the listener
 * presses play (nothing extra is downloaded on page load), at a low
 * sample rate (8 kHz, mono) so a 20 MB song stays a few MB in memory,
 * and reduced to `bars` peaks (0..1). Anything that fails — CORS on a
 * third-party CDN, an old browser without OfflineAudioContext, a file
 * over the size limit — leaves `null`, and the player keeps its flat bars.
 */

const DECODE_RATE = 8000
const MAX_BYTES = 25 * 1024 * 1024
export const WAVEFORM_BARS = 72

/** Peak per bucket, scaled so the loudest bar is 1 (silence → all 0). */
export function computePeaks(samples: Float32Array, bars: number): number[] {
  if (bars <= 0) return []
  const out = new Array<number>(bars).fill(0)
  if (samples.length === 0) return out
  const size = samples.length / bars
  let max = 0
  for (let b = 0; b < bars; b++) {
    const start = Math.floor(b * size)
    const end = Math.max(start + 1, Math.floor((b + 1) * size))
    let peak = 0
    for (let i = start; i < end && i < samples.length; i++) {
      const v = Math.abs(samples[i])
      if (v > peak) peak = v
    }
    out[b] = peak
    if (peak > max) max = peak
  }
  return max > 0 ? out.map((p) => p / max) : out
}

/** Cache key: the file without the signed-URL query string. */
const keyOf = (url: string) => url.split('?')[0]
const cache = new Map<string, number[]>()

type OfflineCtor = new (channels: number, length: number, sampleRate: number) => {
  decodeAudioData: (data: ArrayBuffer) => Promise<{ getChannelData: (c: number) => Float32Array }>
}

export async function loadPeaks(url: string, bars = WAVEFORM_BARS): Promise<number[] | null> {
  const known = cache.get(keyOf(url))
  if (known) return known
  const Ctx = (globalThis as { OfflineAudioContext?: OfflineCtor }).OfflineAudioContext
  if (!Ctx) return null
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const length = Number(res.headers.get('content-length') ?? 0)
    if (length > MAX_BYTES) return null
    const data = await res.arrayBuffer()
    if (data.byteLength > MAX_BYTES) return null
    const audio = await new Ctx(1, DECODE_RATE, DECODE_RATE).decodeAudioData(data)
    const peaks = computePeaks(audio.getChannelData(0), bars)
    cache.set(keyOf(url), peaks)
    return peaks
  } catch {
    return null
  }
}

/** Peaks for `url` once `enabled` (after the first play); null until then. */
export function useWaveformPeaks(url: string | null, enabled: boolean): number[] | null {
  const [peaks, setPeaks] = useState<number[] | null>(url ? cache.get(keyOf(url)) ?? null : null)
  useEffect(() => {
    if (!url) {
      setPeaks(null)
      return
    }
    const known = cache.get(keyOf(url))
    if (known) {
      setPeaks(known)
      return
    }
    setPeaks(null)
    if (!enabled) return
    let cancelled = false
    void loadPeaks(url).then((p) => {
      if (!cancelled) setPeaks(p)
    })
    return () => {
      cancelled = true
    }
  }, [url, enabled])
  return peaks
}

/** Test hook. */
export function clearWaveformCache() {
  cache.clear()
}
