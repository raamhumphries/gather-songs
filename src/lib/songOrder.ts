// ============================================================
// src/lib/songOrder.ts (v0.11.140 — MIX-1)
//
// "A different order on every visit" for /songs, with no SQL.
//
// The operator: the first songs were always the same, so the page felt like
// it had no new or different songs. A plain random order would break paging
// (page 2 repeats some songs and skips others) and change on Back / refresh.
//
// How it works:
//   - song ids are random UUIDs (gen_random_uuid / crypto.randomUUID), so
//     ordering by id is already a random-looking order that never changes;
//   - each visit gets a seed (`?mix=<12 hex>`). It picks a starting point
//     (`pivot`) in that order and a direction. The list is read from the
//     pivot to the end, then wraps around from the start;
//   - the seed stays in the URL, so paging, filters, Back and refresh keep the
//     same order — no song twice, none skipped. A new visit gets a new seed.
//
// Two segments, each a plain indexed range on the primary key:
//   ascending:  [id >= pivot ↑]  then  [id <  pivot ↑]
//   descending: [id <= pivot ↓]  then  [id >  pivot ↓]
// `planMixPage` turns a page's [from, to] into ranges inside the segments.
// ============================================================

const SEED_RE = /^[0-9a-f]{12}$/

/** A fresh random seed (12 hex characters). */
export function newMixSeed(): string {
  const bytes = new Uint8Array(6)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** The seed from the URL, or null when it is missing or malformed. */
export function parseMixSeed(value: string): string | null {
  const v = value.trim().toLowerCase()
  return SEED_RE.test(v) ? v : null
}

/** The UUID where this seed's order starts. */
export function mixPivot(seed: string): string {
  return `${seed.slice(0, 8)}-${seed.slice(8, 12)}-0000-0000-000000000000`
}

/** Half of the seeds read the order backwards — twice the variety. */
export function mixDescending(seed: string): boolean {
  return parseInt(seed[11], 16) % 2 === 1
}

export interface MixSegmentRange {
  /** 'first' = from the pivot on; 'second' = the part before it (wrapped). */
  segment: 'first' | 'second'
  from: number
  to: number
}

/**
 * The ranges to read for rows [from, to] of the wrapped order, given the
 * size of the first segment (`firstCount`) and of the whole list (`total`).
 * Empty when the page is past the end.
 */
export function planMixPage(from: number, to: number, firstCount: number, total: number): MixSegmentRange[] {
  const last = Math.min(to, total - 1)
  if (from > last) return []
  const out: MixSegmentRange[] = []
  if (from < firstCount) out.push({ segment: 'first', from, to: Math.min(last, firstCount - 1) })
  if (last >= firstCount) out.push({ segment: 'second', from: Math.max(from, firstCount) - firstCount, to: last - firstCount })
  return out
}

/** Which order /songs uses. Search and filters keep "newest first". */
export function songListOrder(opts: { searching: boolean; filtered: boolean; sort: string }): 'mix' | 'new' {
  return !opts.searching && !opts.filtered && opts.sort !== 'new' ? 'mix' : 'new'
}

/**
 * A copy of `params` that also carries the address bar's `?mix=`.
 * MixSeedSync writes the seed with `history.replaceState` after load, and in
 * the browser `useSearchParams` did not always have it yet when a button was
 * clicked (found in the v0.11.140 browser check: "newest first" dropped the
 * seed, so "mixed" came back in a new order). Use it whenever a /songs
 * control builds a new URL.
 */
export function withLiveMix(params: URLSearchParams): URLSearchParams {
  const out = new URLSearchParams(params.toString())
  if (!out.has('mix') && typeof window !== 'undefined') {
    const live = parseMixSeed(new URLSearchParams(window.location.search).get('mix') ?? '')
    if (live) out.set('mix', live)
  }
  return out
}
