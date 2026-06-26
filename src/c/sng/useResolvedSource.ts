'use client'

// ============================================================
// useResolvedSource (v0.11.79)
//
// Hook that resolves the currently-playing track into a
// `ResolvedSource` value the media controller can consume.
//
// For native songs uploaded to Supabase Storage, this hook
// also creates a signed URL (60-minute TTL). YouTube / Spotify
// / Suno tracks resolve synchronously from their URLs.
//
// Extracted out of ListeningMode.tsx during the v0.11.79
// file-splitting refactor. The v0.11.78 resolving-leak fix
// is preserved EXACTLY — see the inline notes below.
//
// ============================================================
// v0.11.78 — resolving leak fix (preserved verbatim during split)
//
// The previous version of this effect only called
// `setResolving(false)` inside the success/error branches of the
// async signing IIFE. Every OTHER exit path — `!currentSong`,
// `!initial`, non-native source, `!audioFilePath`, AND the
// `cancelled` early-return inside the async IIFE — left
// `resolving` at whatever its previous value was. If the user
// started on a native (signing-pending) track and then rapidly
// advanced to a non-native track BEFORE signing completed, the
// sequence was:
//   1. Native effect: `setResolving(true)`. Signing in flight.
//   2. User clicks next → non-native track.
//   3. Cleanup fires: `cancelled = true`. New effect body runs.
//   4. Non-native branch: `setResolvedSource(initial); return`.
//      `setResolving(false)` was never called.
//   5. Old signing eventually resolves → `if (cancelled) return`
//      early-return WITHOUT clearing resolving.
// Result: `resolving` stuck true forever. Combined with the play
// button's old disable/icon logic, that locked the user out of
// pausing. The button fix (derivePlayButtonState) is the visible
// UX fix; this is the underlying state-leak fix.
//
// Pattern adopted: `setResolving(false)` at the TOP of every
// non-signing branch (idempotent, safe to call when already false)
// PLUS the existing reset inside the async IIFE. The combination
// guarantees `resolving` is correctly cleared regardless of which
// path the effect takes.
//
// The 10 tests in `src/test/player-button-state.test.ts` are the
// canary that protects this fix end-to-end. If the resolving flag
// gets stuck again, the button will go back to showing a spinner
// during playback and at least one of those tests will fail.
// ============================================================

import { useEffect, useState } from 'react'
import { resolveSource, type ResolvedSource } from '@/lib/media/resolveSource'
import type { SongWithProfile } from '@/t/database'
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseClient = any

export interface UseResolvedSourceInput {
  currentSong: SongWithProfile | null
  supabase: SupabaseClient
  /** Called when the current track cannot be resolved (no source, or
   *  signed-URL creation failed). The parent decides how to advance —
   *  typically `setCurrentIndex((idx) => queue.length === 0 ? 0 : (idx + 1) % queue.length)`.
   *  Wrapping the advance in a callback keeps this hook decoupled from
   *  the queue's shape. */
  advanceOnError: () => void
}

export interface UseResolvedSourceOutput {
  resolvedSource: ResolvedSource | null
  resolving: boolean
}

export function useResolvedSource(input: UseResolvedSourceInput): UseResolvedSourceOutput {
  const { currentSong, supabase, advanceOnError } = input

  // ResolvedSource for the currently-playing track. Includes any
  // already-signed storage URL for native sources. Null until the
  // resolution effect produces it.
  const [resolvedSource, setResolvedSource] = useState<ResolvedSource | null>(null)
  const [resolving, setResolving] = useState(false)

  // ── Resolve the current track into a ResolvedSource ────────
  // For native songs, this also signs the storage URL.
  // Re-runs only on currentSong identity change.
  useEffect(() => {
    let cancelled = false
    if (!currentSong) {
      setResolvedSource(null)
      setResolving(false)
      return
    }
    const initial = resolveSource(currentSong)
    if (!initial) {
      // Shouldn't happen — pool filtering already removed these,
      // but be safe.
      setResolvedSource(null)
      setResolving(false)
      advanceOnError()
      return
    }

    // Non-native sources (or Suno with directAudioUrl) are
    // immediately ready.
    if (initial.driver !== 'native' || initial.directAudioUrl) {
      setResolvedSource(initial)
      setResolving(false)
      return
    }

    // Native source from an uploaded file — sign the storage URL.
    if (!initial.audioFilePath) {
      // Shouldn't happen given the resolver, but defensive.
      setResolvedSource(null)
      setResolving(false)
      advanceOnError()
      return
    }
    setResolving(true)
    void (async () => {
      const { data, error } = await supabase
        .storage
        .from('song-files')
        .createSignedUrl(initial.audioFilePath!, 3600)
      if (cancelled) {
        // v0.11.78 — clear resolving even on cancel so the next
        // non-native track doesn't inherit a stuck spinner. The
        // new effect body (if it ran) will have its own correct
        // value via the branches above; this is the failsafe.
        setResolving(false)
        return
      }
      if (error || !data?.signedUrl) {
        // The storage-policy guard rejected this file (e.g. the
        // song was just made private), or the path is stale.
        // Advance so playback doesn't dead-end.
        setResolvedSource(null)
        advanceOnError()
      } else {
        setResolvedSource({
          driver: 'native',
          song: initial.song,
          sourceLabel: initial.sourceLabel,
          directAudioUrl: data.signedUrl,
        })
      }
      setResolving(false)
    })()
    return () => {
      cancelled = true
    }
  }, [currentSong, supabase, advanceOnError])

  return { resolvedSource, resolving }
}
