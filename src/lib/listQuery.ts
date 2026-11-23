// ============================================================
// src/lib/listQuery.ts (v0.11.138)
//
// Shared helpers for the server-filtered list pages (/songs, /net):
// read a URL parameter safely, page through results, and build the
// links of the pager.
//
// Why: both pages used to read only the first 48 / 60 rows with no way
// to see the rest, so past that number every new song or creator was
// unreachable from the list. Now the server reads one page at a time
// (`range`) and also returns the total number of matches.
//
// Page numbers are bounded (MAX_PAGE) so a hand-written `?page=999999`
// can't ask the database for a huge offset.
// ============================================================

/** Songs per page on /songs (the old fixed limit). */
export const SONGS_PAGE_SIZE = 48
/** Creators per page on /net (the old fixed limit). */
export const NET_PAGE_SIZE = 60
/** The highest page number accepted from the URL. */
export const MAX_PAGE = 200

/**
 * A search parameter as one string. Next.js gives `string[]` when the
 * key repeats (`?genre=a&genre=b`) — the first value wins, as with
 * `URLSearchParams.get`.
 */
export function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return typeof value[0] === 'string' ? value[0] : ''
  return typeof value === 'string' ? value : ''
}

/** `?page=` → a whole number between 1 and MAX_PAGE (1 for anything else). */
export function parsePage(value: string | string[] | undefined): number {
  const raw = firstParam(value).trim()
  if (!/^\d{1,6}$/.test(raw)) return 1
  const n = Number(raw)
  if (n < 1) return 1
  return Math.min(n, MAX_PAGE)
}

/** The inclusive `[from, to]` row range PostgREST's `.range()` takes. */
export function pageRange(page: number, size: number): [number, number] {
  const from = (page - 1) * size
  return [from, from + size - 1]
}

/** Number of pages for `total` rows (at least 1, at most MAX_PAGE). */
export function pageCount(total: number, size: number): number {
  if (!Number.isFinite(total) || total <= 0) return 1
  return Math.min(Math.ceil(total / size), MAX_PAGE)
}

/**
 * The query string for `page`, keeping every other parameter. Page 1
 * drops `page` so the first page keeps its plain URL.
 */
export function pageQuery(
  params: Record<string, string | string[] | undefined>,
  page: number,
): string {
  const out = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (key === 'page') continue
    const v = firstParam(value)
    if (v) out.set(key, v)
  }
  if (page > 1) out.set('page', String(page))
  const s = out.toString()
  return s ? `?${s}` : ''
}

/** Keep `value` only when it is one of `allowed` (else ''). */
export function oneOf<T extends string>(value: string, allowed: readonly T[]): T | '' {
  return (allowed as readonly string[]).includes(value) ? (value as T) : ''
}
