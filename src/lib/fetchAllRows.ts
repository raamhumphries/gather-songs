/**
 * src/lib/fetchAllRows.ts  (SC-1 — the map past 1,000 creators)
 *
 * Supabase (PostgREST) returns at most `max_rows` rows per request — 1,000
 * by default — and drops the rest WITHOUT an error. The map read every
 * creator in one request, so from the 1,001st creator on, people would
 * silently vanish from the map. These helpers read everything, page by page.
 *
 * Built so that NOTHING changes while the data is small:
 *   - `fetchAllRows` first runs the caller's query exactly as before (no
 *     ORDER BY, no range). Only when that returns a full page does it start
 *     over with a stable order and read page by page.
 *   - `inChunks` keeps a single request when the id list is short.
 * The map's client code (tiles, filters, markers, labels) is not touched.
 */

/** Supabase's default `max_rows`. A page this full may have been cut short. */
export const PAGE_SIZE = 1000

/** Safety stop: never loop forever if something misbehaves. */
export const MAX_PAGES = 200

type PageResult<T> = { data: T[] | null; error: unknown }

/**
 * Read all rows of a query.
 *
 * @param firstTry  the query exactly as it was before (no order / range).
 * @param page      the same query with a stable ORDER BY and `.range(from, to)`.
 *
 * On an error in the first try → the same result as before (null data).
 * On an error in a later page → the rows read so far (partial is better
 * than an empty map).
 */
export async function fetchAllRows<T>(
  firstTry: () => PromiseLike<PageResult<T>>,
  page: (from: number, to: number) => PromiseLike<PageResult<T>>,
  pageSize: number = PAGE_SIZE,
): Promise<PageResult<T>> {
  const first = await firstTry()
  if (first.error || !first.data || first.data.length < pageSize) return first

  // A full page: there may be more. Start over in a stable order — paging
  // without ORDER BY can skip or repeat rows.
  const all: T[] = []
  for (let i = 0; i < MAX_PAGES; i++) {
    const from = i * pageSize
    const res = await page(from, from + pageSize - 1)
    if (res.error || !res.data) {
      // Nothing read in order yet → fall back to the first (unordered) page.
      return all.length ? { data: all, error: null } : first
    }
    all.push(...res.data)
    if (res.data.length < pageSize) break
  }
  return { data: all, error: null }
}

/**
 * Run a query per chunk of ids (for `.in('id', ids)`): a long id list makes
 * the request URL too long and the answer can pass `max_rows`. A short list
 * → one request, exactly as before. Returns null if any chunk fails.
 */
export async function inChunks<T>(
  ids: string[],
  query: (chunk: string[]) => PromiseLike<PageResult<T>>,
  chunkSize = 200,
  parallel = 4,
): Promise<T[] | null> {
  const chunks: string[][] = []
  for (let i = 0; i < ids.length; i += chunkSize) chunks.push(ids.slice(i, i + chunkSize))
  const out: T[] = []
  for (let i = 0; i < chunks.length; i += parallel) {
    const results = await Promise.all(chunks.slice(i, i + parallel).map((c) => query(c)))
    for (const r of results) {
      if (r.error) return null
      out.push(...(r.data ?? []))
    }
  }
  return out
}
