'use client'

/**
 * ResultsAnnouncer — accessible polite live-region for filter / search
 * result-count changes (v0.11.60).
 *
 * Why this exists
 * ───────────────
 * Several screens in the app change the visible result set without a
 * full page reload:
 *
 *   - /songs        — filter chips + free-text search soft-navigate via
 *                     router.push(); the server re-fetches and the
 *                     client SongsPageClient receives a new `songs[]`
 *                     prop. The grid swaps under the user.
 *   - /net          — same router.push() pattern; the partner cards
 *                     swap server-side and re-hydrate.
 *   - /map          — filters are pure client-side; `filteredCreators`
 *                     is recomputed via useMemo whenever expertise /
 *                     looking-for / distance state changes.
 *   - MapSearch     — the address autocomplete dropdown re-populates
 *                     as the user types.
 *
 * For sighted users this is fine — the count chip next to the heading
 * updates, the list visibly shrinks/grows. For screen-reader users
 * nothing audibly changes when the result set updates, so they cannot
 * tell whether the filter they just toggled actually narrowed anything.
 *
 * This component renders an off-screen `role="status" aria-live="polite"`
 * region. Whenever the `count` prop changes AFTER the initial mount,
 * it writes a localized "X results match the current filter" sentence
 * into the region and the screen reader picks it up. The initial mount
 * is intentionally silent — the page heading + the natural reading
 * order already convey the starting state; an extra announcement on
 * first paint would just be noise.
 *
 * Debounce
 * ────────
 * `count` can change rapidly (typing in a search box that calls
 * router.push() on every keystroke; dragging the map's distance-radius
 * slider that emits a new value per pixel). Without a debounce we'd
 * stack one announcement per intermediate state and the SR queue would
 * lag behind the visible UI by several seconds. We collapse fast
 * successive changes into a single announcement by waiting `debounceMs`
 * after the LAST change before writing into the live region. 400 ms is
 * the default — long enough to coalesce a typed phrase, short enough
 * to feel responsive when the user pauses.
 *
 * Why we don't include a `signature` prop
 * ───────────────────────────────────────
 * An earlier draft accepted a `signature` string (a hash of the active
 * filter state) so that a filter change yielding the SAME count would
 * still announce. That conflicted with the "avoid duplicate
 * announcements" requirement — re-announcing the same number on every
 * tag toggle is noise. Tracking pure count changes is the right
 * balance: filters that actually narrow / broaden / clear the result
 * set always change the count and therefore always announce; filters
 * that happen to produce the same count are silent (and the visible
 * UI is the only feedback they need).
 *
 * Note on aria-atomic
 * ───────────────────
 * `aria-atomic="true"` makes the SR read the ENTIRE region text on
 * every change, even if only part of it changed. Combined with the
 * debounce this means each filter change produces exactly one clean
 * announcement of the current state — never a fragment, never a
 * carry-over from the previous state.
 */

import { useEffect, useRef, useState } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'

interface ResultsAnnouncerProps {
  /** Current number of visible results. */
  count: number
  /**
   * i18n key whose value MUST contain `{count}`. Used for the non-zero
   * announcement (e.g. `a11y.results.songs_count`).
   */
  messageKey: string
  /**
   * Optional i18n key for the zero-result case. When provided AND
   * `count === 0`, this key is used instead of `messageKey`. The
   * template does NOT need a `{count}` placeholder (zero implies
   * itself). Falls back to `messageKey` if omitted.
   */
  zeroMessageKey?: string
  /**
   * Debounce window in milliseconds. Default 400 ms — collapses
   * keystroke-driven and slider-drag-driven bursts into a single
   * announcement. Set lower (e.g. 100 ms) for fields that are already
   * debounced upstream (autocomplete dropdowns).
   */
  debounceMs?: number
}

export function ResultsAnnouncer({
  count,
  messageKey,
  zeroMessageKey,
  debounceMs = 400,
}: ResultsAnnouncerProps) {
  const { t } = useTranslation()
  const [message, setMessage] = useState('')

  // Initial mount must be silent. The page heading and surrounding
  // content already convey the starting state; an immediate
  // "X results" announcement on first paint is redundant noise that
  // also fires before the user has had a chance to read the page.
  const isFirstRenderRef = useRef(true)
  // Last announced count — guards against rerenders that don't
  // actually change the count (e.g. unrelated parent state updates).
  const lastCountRef = useRef<number>(count)
  // Pending timeout handle for the debounced announcement.
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    // Capture the starting count on first run, then bail. No
    // announcement on initial mount.
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false
      lastCountRef.current = count
      return
    }

    // Same count as last time → nothing audibly changed. Stay silent
    // to honour the "avoid duplicate announcements" rule.
    if (count === lastCountRef.current) return
    lastCountRef.current = count

    // Coalesce rapid changes (typing, slider drag, filter spam) into
    // a single announcement at the end of the burst.
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = setTimeout(() => {
      const template =
        count === 0 && zeroMessageKey ? t(zeroMessageKey) : t(messageKey)
      setMessage(template.replace('{count}', String(count)))
    }, debounceMs)

    return () => {
      // Cleanup runs both on prop-driven re-runs (which is fine — the
      // newly-scheduled timer above takes over) and on unmount. We
      // clear unconditionally; a stale timer firing after unmount
      // would try to setState on a torn-down node.
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [count, messageKey, zeroMessageKey, debounceMs, t])

  return (
    <div
      className="sr-only"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {message}
    </div>
  )
}
