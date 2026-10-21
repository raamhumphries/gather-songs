/**
 * src/lib/matching.ts  (v0.11.114)
 *
 * "Creators looking for exactly you" on the dashboard. Two directions,
 * from tags people already chose on their profile:
 *   - who's looking for me: their "looking for" ∩ my expertise;
 *   - who I'm looking for:  their expertise ∩ my "looking for".
 *
 * Pure (unit-tested in src/test/matching.test.ts); the dashboard fetches
 * the tag rows and the matched profiles (src/lib/matchingData.ts).
 */
import { canonicalTag, canonicalTags, tagVariants } from '@/lib/constants'

export interface TagRow { profile_id: string; tag: string }

export interface TagMatch {
  profileId: string
  /** The shared tags, canonical spelling, in the order of `wanted`. */
  tags: string[]
}

export const MATCH_LIMIT = 6

/** Every stored spelling of the wanted tags — for an `.in('tag', …)` query. */
export function queryTags(wanted: string[]): string[] {
  return [...new Set(canonicalTags(wanted).flatMap(tagVariants))]
}

/**
 * Groups rows per person (me left out), keeps only the wanted tags, and
 * ranks by how many tags match — ties keep the order the rows came in.
 */
export function rankMatches(rows: TagRow[], wanted: string[], selfId: string, limit = MATCH_LIMIT): TagMatch[] {
  const order = canonicalTags(wanted)
  const want = new Set(order)
  const byProfile = new Map<string, Set<string>>()
  for (const row of rows) {
    if (row.profile_id === selfId) continue
    const tag = canonicalTag(row.tag)
    if (!want.has(tag)) continue
    let set = byProfile.get(row.profile_id)
    if (!set) { set = new Set(); byProfile.set(row.profile_id, set) }
    set.add(tag)
  }
  return [...byProfile.entries()]
    .map(([profileId, set]) => ({ profileId, tags: order.filter((t) => set.has(t)) }))
    .sort((a, b) => b.tags.length - a.tags.length)
    .slice(0, limit)
}
