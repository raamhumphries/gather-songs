'use client'

import { useEffect } from 'react'

/**
 * MixSeedSync (v0.11.140 — MIX-1) — writes this visit's shuffle seed into the
 * address bar (`?mix=…`) without a navigation or a history entry. From then
 * on Back, refresh, paging and the filters (which copy the URL's parameters)
 * keep the same order. Next.js syncs `useSearchParams` with
 * `history.replaceState`. Renders nothing.
 */
export function MixSeedSync({ seed }: { seed: string }) {
  useEffect(() => {
    const url = new URL(window.location.href)
    if (url.searchParams.get('mix') === seed) return
    url.searchParams.set('mix', seed)
    window.history.replaceState(null, '', `${url.pathname}?${url.searchParams.toString()}${url.hash}`)
  }, [seed])
  return null
}
