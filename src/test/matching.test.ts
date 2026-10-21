/**
 * src/test/matching.test.ts  (v0.11.114)
 *
 * "Matches for you": the ranking rules (src/lib/matching.ts) and the
 * dashboard fetch against a fake Supabase (src/lib/matchingData.ts).
 */
import { describe, it, expect } from 'vitest'
import { rankMatches, queryTags, MATCH_LIMIT } from '@/lib/matching'
import { getDashMatches } from '@/lib/matchingData'

describe('rankMatches', () => {
  it('groups per person, keeps wanted tags only, most shared tags first, me left out', () => {
    const rows = [
      { profile_id: 'a', tag: 'מיקסר/ת' },
      { profile_id: 'b', tag: 'מיקסר/ת' },
      { profile_id: 'b', tag: 'גיטריסט/ית' },
      { profile_id: 'b', tag: 'DJ' },
      { profile_id: 'me', tag: 'מיקסר/ת' },
      { profile_id: 'a', tag: 'מיקסר/ת' },
    ]
    expect(rankMatches(rows, ['גיטריסט/ית', 'מיקסר/ת'], 'me')).toEqual([
      { profileId: 'b', tags: ['גיטריסט/ית', 'מיקסר/ת'] },
      { profileId: 'a', tags: ['מיקסר/ת'] },
    ])
  })

  it('old spellings count as the current tag', () => {
    expect(rankMatches([{ profile_id: 'a', tag: 'תופף/ת' }], ['מתופף/ת'], 'me')).toEqual([{ profileId: 'a', tags: ['מתופף/ת'] }])
    expect(queryTags(['מתופף/ת'])).toEqual(expect.arrayContaining(['מתופף/ת', 'תופף/ת']))
  })

  it(`at most ${MATCH_LIMIT}`, () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ profile_id: `p${i}`, tag: 'DJ' }))
    expect(rankMatches(rows, ['DJ'], 'me')).toHaveLength(MATCH_LIMIT)
  })
})

/** A fake client: `from(table)` → builder; awaiting it returns `tables[table]` filtered by the recorded eq / in. */
function fakeClient(tables: Record<string, Record<string, unknown>[]>, calls: string[] = []) {
  return {
    from(table: string) {
      const filters: ((r: Record<string, unknown>) => boolean)[] = []
      const b: Record<string, unknown> = {}
      b.select = () => b
      b.limit = () => b
      b.eq = (c: string, v: unknown) => { filters.push((r) => r[c] === v); return b }
      b.neq = (c: string, v: unknown) => { filters.push((r) => r[c] !== v); return b }
      b.in = (c: string, vs: unknown[]) => { calls.push(`${table}.in(${c})`); filters.push((r) => vs.includes(r[c])); return b }
      b.then = (resolve: (v: unknown) => void) => resolve({ data: (tables[table] ?? []).filter((r) => filters.every((f) => f(r))), error: null })
      return b
    },
  } as never
}

describe('getDashMatches', () => {
  const profiles = [
    { id: 'me', username: 'me', display_name: 'אני', avatar_url: null, city: null },
    { id: 'noa', username: 'noa', display_name: 'נועה', avatar_url: null, city: 'חיפה' },
    { id: 'ron', username: 'ron', display_name: null, avatar_url: null, city: null },
  ]

  it('both directions, with names', async () => {
    const data = await getDashMatches(fakeClient({
      profiles,
      profile_expertise_tags: [
        { profile_id: 'me', tag: 'מיקסר/ת' },
        { profile_id: 'ron', tag: 'זמר/זמרת' },
      ],
      profile_looking_for_tags: [
        { profile_id: 'me', tag: 'זמר/זמרת' },
        { profile_id: 'noa', tag: 'מיקסר/ת' },
      ],
    }), 'me')
    expect(data.myExpertise).toEqual(['מיקסר/ת'])
    expect(data.lookingForMe).toEqual([{ profileId: 'noa', tags: ['מיקסר/ת'], username: 'noa', name: 'נועה', avatarUrl: null, city: 'חיפה', openToCollab: false, tagline: null }])
    expect(data.forMe).toEqual([{ profileId: 'ron', tags: ['זמר/זמרת'], username: 'ron', name: 'ron', avatarUrl: null, city: null, openToCollab: false, tagline: null }])
  })

  it('no tags of my own → no search at all', async () => {
    const calls: string[] = []
    const data = await getDashMatches(fakeClient({ profiles }, calls), 'me')
    expect(data).toEqual({ myExpertise: [], myLookingFor: [], lookingForMe: [], forMe: [] })
    expect(calls).toEqual([])
  })
})
