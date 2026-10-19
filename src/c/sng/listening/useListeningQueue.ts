'use client'

import { useCallback, useEffect, useState } from 'react'
import { shuffle } from '@/lib/utils'
import type { SongWithProfile } from '@/t/database'

/**
 * src/c/sng/listening/useListeningQueue.ts  (v0.11.97 — C-7)
 *
 * The listening queue, split out of `ListeningMode.tsx` verbatim: a
 * shuffled copy of the filtered pool, rebuilt whenever the pool
 * changes (the playing song moves to the front), the current index,
 * and the transport moves.
 *
 * `advance` depends on `queue.length` only — the resolver's
 * advance-on-error callback, the end-of-track handler and "next" are
 * the same move, and the resolve effect re-running when the queue size
 * changes is intended (as before the split).
 *
 * Behaviour lock: `src/test/listening-mode.render.test.tsx`.
 */
export function useListeningQueue(filteredPool: SongWithProfile[]) {
  const [queue, setQueue] = useState<SongWithProfile[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)

  const currentSong: SongWithProfile | null = queue[currentIndex] ?? null

  // ── Build/refresh the queue when the filtered pool changes ─
  useEffect(() => {
    const playingId = currentSong?.id
    const shuffled = shuffle(filteredPool)
    if (playingId) {
      const idx = shuffled.findIndex((s) => s.id === playingId)
      if (idx > 0) {
        const [moved] = shuffled.splice(idx, 1)
        shuffled.unshift(moved)
      }
    }
    setQueue(shuffled)
    setCurrentIndex(0)
    // We intentionally omit `currentSong` from deps — including it
    // would re-shuffle the queue on every track advance, defeating
    // the "stable random order" expectation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredPool])

  const advance = useCallback(() => {
    setCurrentIndex((idx) =>
      queue.length === 0 ? 0 : (idx + 1) % queue.length,
    )
  }, [queue.length])

  /** Back one track — or, after the first 3 seconds, restart this one. */
  const previous = useCallback((currentTime: number, seek: (t: number) => void) => {
    if (currentTime > 3) {
      seek(0)
      return
    }
    setCurrentIndex((idx) =>
      queue.length === 0 ? 0 : (idx - 1 + queue.length) % queue.length,
    )
  }, [queue.length])

  const reshuffle = useCallback(() => {
    setQueue((q) => {
      if (q.length <= 1) return q
      const [head, ...tail] = q
      const shuffledTail = shuffle(tail)
      return [head, ...shuffledTail]
    })
  }, [])

  return { queue, currentIndex, currentSong, advance, previous, reshuffle }
}
