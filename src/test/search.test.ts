/**
 * src/test/search.test.ts  (v0.11.87)
 *
 * Pins for the site-wide search core (`src/lib/search.ts`):
 *
 *   - `sanitizeSearchTerm()` — the perimeter for the creators query,
 *     which embeds the term in RAW PostgREST `.or()` syntax. Every
 *     character with meaning there must be removed.
 *   - `searchSite()` — query shape against a recording fake client:
 *     public songs only, explicit column lists (never `*`), partial
 *     failure flagged but not fatal. v0.11.88: round-1 tag lookups,
 *     `id.in.(…)` built only from real UUIDs, city + matched tag.
 *   - `buildWebsiteSchema()` — the JSON-LD `SearchAction` that the
 *     search page unblocked (locale-aware target).
 */

import { describe, it, expect } from 'vitest'
import {
  sanitizeSearchTerm,
  searchSite,
  SEARCH_MAX_LENGTH,
  SEARCH_PREVIEW_LIMIT,
  SEARCH_TAG_LOOKUP_LIMIT,
} from '@/lib/search'
import { buildWebsiteSchema } from '@/lib/seoSchema'

describe('sanitizeSearchTerm', () => {
  it('returns empty for non-strings, empty and whitespace', () => {
    expect(sanitizeSearchTerm(undefined)).toBe('')
    expect(sanitizeSearchTerm(null)).toBe('')
    expect(sanitizeSearchTerm(42)).toBe('')
    expect(sanitizeSearchTerm('')).toBe('')
    expect(sanitizeSearchTerm('   ')).toBe('')
  })

  it('returns empty below the minimum length', () => {
    expect(sanitizeSearchTerm('a')).toBe('')
    expect(sanitizeSearchTerm(' a ')).toBe('')
  })

  it('keeps Hebrew, English, digits, dots, hyphens and inner spaces', () => {
    expect(sanitizeSearchTerm('  שיר   אהבה ')).toBe('שיר אהבה')
    expect(sanitizeSearchTerm('DJ-Noa 2.0')).toBe('DJ-Noa 2.0')
  })

  it('removes PostgREST filter syntax so .or() cannot be extended', () => {
    // A crafted input that would otherwise close the ilike value and
    // add a condition of the attacker's choosing.
    const out = sanitizeSearchTerm('x,id.eq.1)')
    expect(out).not.toMatch(/[,()]/)
    expect(sanitizeSearchTerm('a"b\'c\\d:e')).toBe('a b c d e')
  })

  it('removes LIKE wildcards so "%" cannot match everything', () => {
    expect(sanitizeSearchTerm('%%')).toBe('')
    expect(sanitizeSearchTerm('_*')).toBe('')
    expect(sanitizeSearchTerm('ab%cd_ef*')).toBe('ab cd ef')
  })

  it('caps the length', () => {
    expect(sanitizeSearchTerm('א'.repeat(500))).toHaveLength(SEARCH_MAX_LENGTH)
  })
})

// ── Recording fake of the PostgREST builder ─────────────────────────
type Call = [method: string, ...args: unknown[]]
interface Recorded { table: string; calls: Call[] }

function fakeClient(responses: Record<string, { data: unknown; error: unknown }>) {
  const recorded: Recorded[] = []
  const client = {
    from(table: string) {
      const rec: Recorded = { table, calls: [] }
      recorded.push(rec)
      const builder: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'ilike', 'not', 'or', 'order', 'limit']) {
        builder[m] = (...args: unknown[]) => { rec.calls.push([m, ...args]); return builder }
      }
      builder.then = (resolve: (v: unknown) => void) => resolve(responses[table])
      return builder
    },
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { client: client as any, recorded }
}

const args = (rec: Recorded, method: string) => rec.calls.find(c => c[0] === method)?.slice(1)

const SONG_ID = '11111111-1111-4111-8111-111111111111'
const PROFILE_ID = '22222222-2222-4222-8222-222222222222'

describe('searchSite', () => {
  const ok = {
    song_tags: { data: [], error: null },
    profile_expertise_tags: { data: [], error: null },
    songs: { data: [{ id: 's1', title: 'שיר', genre: null, cover_url: null, owner: null }], error: null },
    profiles: { data: [{ id: 'p1', username: 'noa', display_name: 'נועה', avatar_url: null, city: null }], error: null },
  }
  const find = (recorded: Recorded[], table: string) => recorded.find(r => r.table === table)!

  it('makes no request for an unsearchable term', async () => {
    const { client, recorded } = fakeClient(ok)
    const res = await searchSite(client, ' a ')
    expect(recorded).toHaveLength(0)
    expect(res).toEqual({ term: '', songs: [], creators: [], failed: false })
  })

  it('looks up matching song tags and expertise tags first (round 1)', async () => {
    const { client, recorded } = fakeClient(ok)
    await searchSite(client, 'פופ')
    expect(recorded.map(r => r.table)).toEqual(['song_tags', 'profile_expertise_tags', 'songs', 'profiles'])
    for (const table of ['song_tags', 'profile_expertise_tags']) {
      const rec = find(recorded, table)
      expect(args(rec, 'ilike')).toEqual(['tag', '%פופ%'])
      expect(args(rec, 'limit')).toEqual([SEARCH_TAG_LOOKUP_LIMIT])
    }
  })

  it('queries public songs by title with an explicit column list', async () => {
    const { client, recorded } = fakeClient(ok)
    await searchSite(client, 'אהבה')
    const songs = find(recorded, 'songs')
    expect(args(songs, 'select')?.[0]).not.toContain('*')
    expect(args(songs, 'eq')).toEqual(['is_public', true])
    expect(args(songs, 'or')).toEqual(['title.ilike.%אהבה%'])
    expect(args(songs, 'limit')).toEqual([SEARCH_PREVIEW_LIMIT])
  })

  it('queries creators by display name, username OR city, never SELECT *', async () => {
    const { client, recorded } = fakeClient(ok)
    await searchSite(client, 'noa', 24)
    const profiles = find(recorded, 'profiles')
    const columns = String(args(profiles, 'select')?.[0])
    expect(columns).not.toContain('*')
    // Public-by-design columns only (profile_private data never selected).
    expect(columns.split(',').map(c => c.trim()).sort())
      .toEqual(['avatar_url', 'city', 'display_name', 'id', 'username'])
    expect(args(profiles, 'or')).toEqual(['display_name.ilike.%noa%,username.ilike.%noa%,city.ilike.%noa%'])
    expect(args(profiles, 'limit')).toEqual([24])
  })

  it('adds tag matches to the .or() as id.in.(…) and reports the matched tag', async () => {
    const { client, recorded } = fakeClient({
      song_tags: { data: [{ song_id: SONG_ID, tag: 'פופ' }, { song_id: SONG_ID, tag: 'פופ-רוק' }], error: null },
      profile_expertise_tags: { data: [{ profile_id: PROFILE_ID, tag: 'מפיק פופ' }], error: null },
      songs: { data: [{ id: SONG_ID, title: 'בלי מילה', genre: null, cover_url: null, owner: null }], error: null },
      profiles: { data: [{ id: PROFILE_ID, username: 'dan', display_name: 'דן', avatar_url: null, city: null }], error: null },
    })
    const res = await searchSite(client, 'פופ')
    expect(args(find(recorded, 'songs'), 'or')).toEqual([`title.ilike.%פופ%,id.in.(${SONG_ID})`])
    expect(args(find(recorded, 'profiles'), 'or'))
      .toEqual([`display_name.ilike.%פופ%,username.ilike.%פופ%,city.ilike.%פופ%,id.in.(${PROFILE_ID})`])
    expect(res.songs[0].matched_tag).toBe('פופ')         // first tag per id
    expect(res.creators[0].matched_tag).toBe('מפיק פופ')
  })

  it('leaves matched_tag null for title / name matches', async () => {
    const { client } = fakeClient(ok)
    const res = await searchSite(client, 'ab')
    expect(res.songs[0].matched_tag).toBeNull()
    expect(res.creators[0].matched_tag).toBeNull()
  })

  it('never embeds a non-UUID id from round 1 into the filter', async () => {
    const { client, recorded } = fakeClient({
      ...ok,
      song_tags: { data: [{ song_id: 'x),is_public.eq.false', tag: 't' }], error: null },
    })
    await searchSite(client, 'ab')
    expect(args(find(recorded, 'songs'), 'or')).toEqual(['title.ilike.%ab%'])
  })

  it('embeds only the sanitised term in the .or() filter', async () => {
    const { client, recorded } = fakeClient(ok)
    const res = await searchSite(client, 'x,id.eq.1)')
    const filter = String(args(find(recorded, 'profiles'), 'or')?.[0])
    // Exactly the separators between the three conditions.
    expect(filter.split(',')).toHaveLength(3)
    expect(filter).not.toMatch(/[()]/)
    expect(res.term).toBe(sanitizeSearchTerm('x,id.eq.1)'))
  })

  it('returns both sections and failed=false on success', async () => {
    const { client } = fakeClient(ok)
    const res = await searchSite(client, 'ab')
    expect(res.songs).toHaveLength(1)
    expect(res.creators).toHaveLength(1)
    expect(res.failed).toBe(false)
  })

  it('keeps the healthy section and flags failed when one query errors', async () => {
    const { client } = fakeClient({ ...ok, songs: { data: null, error: { message: 'boom' } } })
    const res = await searchSite(client, 'ab')
    expect(res.songs).toEqual([])
    expect(res.creators).toHaveLength(1)
    expect(res.failed).toBe(true)
  })

  it('still runs round 2 when a tag lookup fails (tag matches dropped)', async () => {
    const { client, recorded } = fakeClient({ ...ok, song_tags: { data: null, error: { message: 'boom' } } })
    const res = await searchSite(client, 'ab')
    expect(args(find(recorded, 'songs'), 'or')).toEqual(['title.ilike.%ab%'])
    expect(res.songs).toHaveLength(1)
    expect(res.failed).toBe(true)
  })
})

describe('buildWebsiteSchema SearchAction (v0.11.87)', () => {
  function searchAction(locale: 'he' | 'en') {
    const graph = buildWebsiteSchema('Gather Songs', 'tagline', locale)['@graph'] as Record<string, unknown>[]
    return graph.find(n => n['@type'] === 'WebSite')!.potentialAction as Record<string, unknown>
  }

  it('declares a SearchAction pointing at /search for Hebrew', () => {
    const action = searchAction('he')
    expect(action['@type']).toBe('SearchAction')
    expect((action.target as Record<string, string>).urlTemplate)
      .toMatch(/^https:\/\/[^/]+\/search\?q=\{search_term_string\}$/)
    expect(action['query-input']).toBe('required name=search_term_string')
  })

  it('points the English home page at /en/search', () => {
    expect((searchAction('en').target as Record<string, string>).urlTemplate)
      .toMatch(/^https:\/\/[^/]+\/en\/search\?q=\{search_term_string\}$/)
  })
})
