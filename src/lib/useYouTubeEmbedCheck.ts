'use client'

import { useEffect, useState } from 'react'
import type { YouTubeEmbedStatus } from '@/lib/mediaLinks'

/**
 * useYouTubeEmbedCheck(id)  (v0.11.95)
 *
 * Asks `/api/media-check` whether the YouTube video `id` can play inside
 * our page. `checking` while the answer is on its way (debounced 400 ms),
 * `idle` with no id. Answers are remembered for the page's lifetime.
 * Network trouble resolves to `unknown`, which forms treat as fine.
 */
export type YouTubeCheckState = YouTubeEmbedStatus | 'idle' | 'checking'

const cache = new Map<string, YouTubeEmbedStatus>()

export function useYouTubeEmbedCheck(id: string | null): YouTubeCheckState {
  const [state, setState] = useState<YouTubeCheckState>(id ? cache.get(id) ?? 'checking' : 'idle')

  useEffect(() => {
    if (!id) {
      setState('idle')
      return
    }
    const known = cache.get(id)
    if (known) {
      setState(known)
      return
    }
    setState('checking')
    let cancelled = false
    const timer = setTimeout(async () => {
      let status: YouTubeEmbedStatus = 'unknown'
      try {
        const res = await fetch(`/api/media-check?youtube=${encodeURIComponent(id)}`)
        const body = (await res.json()) as { status?: YouTubeEmbedStatus }
        if (body.status === 'ok' || body.status === 'blocked' || body.status === 'missing') status = body.status
      } catch {
        status = 'unknown'
      }
      if (status !== 'unknown') cache.set(id, status)
      if (!cancelled) setState(status)
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [id])

  return state
}

/** Test hook: forget remembered answers. */
export function clearYouTubeEmbedCache() {
  cache.clear()
}
