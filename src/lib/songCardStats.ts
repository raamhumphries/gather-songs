/**
 * src/lib/songCardStats.ts  (v0.11.150 — CRS-2)
 *
 * The song card shows how many suggestions (the site's comments) a song has.
 *
 * The number arrives in the same query as the card, as PostgREST's embedded
 * count: add `SUGGESTION_COUNT_EMBED` to the `select` and each row carries
 * `suggestion_count: [{ count: N }]` (aliased — see below). No SQL: the count runs under the
 * reader's RLS (`song_suggestions_select` — not soft-deleted, on a public
 * song or my own), so it is exactly the list the song page shows that reader.
 *
 * A query that did not ask for it leaves the card as it was: `readSuggestionCount`
 * answers `null` and the card shows no number.
 */
import { captureMonitoredError } from '@/lib/monitoring'

/** Add to a `songs` select (or to an embedded `songs (...)`). */
export const SUGGESTION_COUNT_EMBED = 'suggestion_count:song_suggestions(count)'

export interface WithSuggestionCount {
  suggestion_count?: { count: number }[] | null
}

/** The suggestion count, or `null` when the row's query did not ask for it. */
export function readSuggestionCount(song: WithSuggestionCount): number | null {
  const embed = song.suggestion_count
  if (!Array.isArray(embed)) return null
  const n = embed[0]?.count
  // An embedded count over zero rows still answers `[{ count: 0 }]`; an empty
  // array is read the same way.
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 0
}

/**
 * A song list whose query failed used to look exactly like an empty one
 * ("no songs"), with nothing logged. Every grid that asks for the count
 * reports the failure, so it is seen instead of shown as "empty".
 */
export function reportSongListError(
  error: { code?: string; message?: string } | null | undefined,
  route: string,
): void {
  if (!error) return
  captureMonitoredError(new Error('song list query failed'), {
    route,
    extra: { code: error.code, message: error.message },
  })
}
