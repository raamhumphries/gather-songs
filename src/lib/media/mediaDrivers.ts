// ============================================================
// src/lib/media/mediaDrivers.ts  (v0.11.102 — C-10)
//
// The imperative controls of `useMediaController`, per driver, moved
// out of the hook's play / pause / seek callbacks. The hook keeps the
// React state: it marks native audio as playing after a successful
// `playDriver`, and moves `currentTime` after a successful `seekDriver`.
// Behaviour lock: `src/test/media-controller.lock.test.tsx`.
// ============================================================

import type { SpotifyController, YTPlayer } from './embedSdks'

export type DriverKind = 'native' | 'youtube' | 'spotify'

export interface DriverHandles {
  audio: HTMLAudioElement | null
  yt: YTPlayer | null
  sp: SpotifyController | null
}

/** Best-effort play. True if playback was started (or requested, for the embeds). */
export async function playDriver(driver: DriverKind | null, h: DriverHandles): Promise<boolean> {
  if (!driver) return false
  if (driver === 'native') {
    const el = h.audio
    if (!el) return false
    try {
      await el.play()
      return true
    } catch {
      return false
    }
  }
  if (driver === 'youtube') {
    const yt = h.yt
    if (!yt) return false
    try { yt.playVideo(); return true } catch { return false }
  }
  if (driver === 'spotify') {
    const sp = h.sp
    if (!sp) return false
    try { sp.resume(); return true } catch {
      try { sp.play(); return true } catch { return false }
    }
  }
  return false
}

export function pauseDriver(driver: DriverKind | null, h: DriverHandles): void {
  if (driver === 'native') {
    const el = h.audio
    if (el) el.pause()
  } else if (driver === 'youtube') {
    const yt = h.yt
    if (yt) { try { yt.pauseVideo() } catch { /* */ } }
  } else if (driver === 'spotify') {
    const sp = h.sp
    if (sp) { try { sp.pause() } catch { /* */ } }
  }
}

/** Seconds from start. True when the active player took the seek. */
export function seekDriver(driver: DriverKind | null, h: DriverHandles, seconds: number): boolean {
  if (driver === 'native') {
    const el = h.audio
    if (el) { el.currentTime = seconds; return true }
  } else if (driver === 'youtube') {
    const yt = h.yt
    if (yt) { try { yt.seekTo(seconds, true); return true } catch { /* */ } }
  } else if (driver === 'spotify') {
    const sp = h.sp
    if (sp) { try { sp.seek(seconds); return true } catch { /* */ } }
  }
  return false
}
