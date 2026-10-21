import type { MapCreator } from '@/t/database'
import { haversineDistanceKm } from '@/lib/geo'
import { categoryOf, type MarkerCategory } from './markerStyles'

/**
 * src/c/map/filterCreators.ts  (v0.11.98 — C-8)
 *
 * The /map shell's pure derivations, split out of `CreatorMap.tsx`
 * verbatim: the tag lists for the filter panel, tag + distance
 * filtering, and the marker categories in use (for the legend).
 *
 * Behaviour lock: `src/test/creator-map.render.test.tsx`.
 */

export interface DistanceState {
  source: string
  center: { lat: number; lng: number } | null
  radiusKm: number
}

/** Every expertise / looking-for tag on the map, unique and sorted. */
export function collectTags(creators: MapCreator[]) {
  const expertiseSet = new Set<string>()
  const lookingForSet = new Set<string>()
  creators.forEach((creator) => {
    creator.expertise_tags?.forEach((tag) => expertiseSet.add(tag))
    creator.looking_for_tags?.forEach((tag) => lookingForSet.add(tag))
  })
  return {
    allExpertiseTags: Array.from(expertiseSet).sort(),
    allLookingForTags: Array.from(lookingForSet).sort(),
  }
}

/**
 * Any-of within each tag group, both groups must match; the distance
 * filter applies only when a source is selected AND a finite center
 * exists. With no active filter the input array itself is returned.
 * v0.11.119 — `onlyOpenCall` keeps creators with an open call on one of
 * their songs (m025).
 */
export function filterCreators(
  creators: MapCreator[],
  selectedExpertise: string[],
  selectedLookingFor: string[],
  distance: DistanceState,
  onlyOpenCall = false,
): MapCreator[] {
  const distanceActive =
    distance.source !== 'none' &&
    distance.center !== null &&
    Number.isFinite(distance.center.lat) &&
    Number.isFinite(distance.center.lng)

  const noTagFilters =
    selectedExpertise.length === 0 && selectedLookingFor.length === 0
  if (noTagFilters && !distanceActive && !onlyOpenCall) return creators

  return creators.filter((creator) => {
    if (onlyOpenCall && !creator.open_calls?.length) return false
    const matchesExpertise =
      selectedExpertise.length === 0 ||
      selectedExpertise.some((tag) => creator.expertise_tags?.includes(tag))
    const matchesLookingFor =
      selectedLookingFor.length === 0 ||
      selectedLookingFor.some((tag) => creator.looking_for_tags?.includes(tag))
    if (!matchesExpertise || !matchesLookingFor) return false

    if (distanceActive) {
      const km = haversineDistanceKm(
        distance.center!.lat,
        distance.center!.lng,
        creator.map_lat,
        creator.map_lng,
      )
      if (!(km <= distance.radiusKm)) return false
    }
    return true
  })
}

/** The marker categories present, for the legend. */
export function usedCategoriesOf(creators: MapCreator[]): MarkerCategory[] {
  const set = new Set<MarkerCategory>()
  creators.forEach((c) => set.add(categoryOf(c.expertise_tags || [])))
  return Array.from(set)
}

/**
 * v0.11.98 (§0.11.98-B) — should the markers rebuild re-frame the map?
 * Yes on the first fit, when a re-fit was requested (clear-all, new
 * dataset), and — new — when a filter left NONE of its results inside
 * the visible map: the operator saw the markers "vanish" after filtering
 * while the matches sat outside the current view. While at least one
 * result is visible (e.g. dragging the radius slider) the view stays
 * put, keeping the 0.11.42 rule that stopped the pan / zoom storm.
 */
export function shouldFitToResults(opts: { firstFitDone: boolean; refitRequested: boolean; anyInView: boolean }): boolean {
  return !opts.firstFitDone || opts.refitRequested || !opts.anyInView
}
