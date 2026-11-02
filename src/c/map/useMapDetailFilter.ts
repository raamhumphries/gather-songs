'use client'

import { useCallback, useMemo, useState } from 'react'
import type { MapCreator } from '@/t/database'
import { activeDetailCount, matchesDetails, parseDetailFilters } from '@/lib/detailFilters'

/**
 * src/c/map/useMapDetailFilter.ts  (v0.11.128 — P-4b)
 *
 * The map's details / services filter — the same rules as partner search
 * (src/lib/detailFilters.ts). It opens when exactly ONE role is chosen in
 * the map's role filter (the map allows several; details belong to one).
 * Choosing another role leaves the old role's choices behind: they are
 * kept per role and only the current role's count.
 *
 * Added beside the map's existing filters on purpose, without touching
 * them (operator, 2026-11-02: don't restructure the map). `apply` runs
 * AFTER `filterCreators` and returns the very same array when nothing is
 * chosen, so the map's existing re-fit rules see no change.
 */
export function useMapDetailFilter(selectedExpertise: string[]) {
  const role = selectedExpertise.length === 1 ? selectedExpertise[0] : null
  const [state, setState] = useState<{ role: string | null; values: Record<string, string> }>({ role: null, values: {} })
  const values = useMemo(() => (state.role === role ? state.values : {}), [state, role])

  const params = useMemo(() => ({ ...(role ? { expertise: role } : {}), ...values }), [role, values])
  const filters = useMemo(() => parseDetailFilters(params), [params])
  const activeCount = activeDetailCount(filters)

  const update = useCallback((key: string, value: string) => {
    setState((s) => {
      const next = { ...(s.role === role ? s.values : {}) }
      if (value) next[key] = value
      else delete next[key]
      return { role, values: next }
    })
  }, [role])

  const clear = useCallback(() => setState({ role: null, values: {} }), [])

  const apply = useCallback(
    (list: MapCreator[]) => (activeCount === 0 ? list : list.filter((c) => matchesDetails(c.role_details, c.services, filters))),
    [activeCount, filters],
  )

  return { role, params, activeCount, update, clear, apply }
}
