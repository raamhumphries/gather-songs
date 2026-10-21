import type { createClient } from '@/lib/sb/server'
import { canonicalTags } from '@/lib/constants'
import { queryTags, rankMatches, type TagMatch, type TagRow } from '@/lib/matching'
import { getProfileExtras } from '@/lib/profileExtras'

/**
 * src/lib/matchingData.ts  (v0.11.114)
 *
 * Server fetch for the dashboard's matches (rules in src/lib/matching.ts).
 * Never throws — a failed query just means no matches.
 */

type ServerClient = Awaited<ReturnType<typeof createClient>>

export interface MatchedPerson extends TagMatch {
  username: string
  name: string
  avatarUrl: string | null
  city: string | null
  /** v0.11.116 (m024) — false / null before the operator runs it. */
  openToCollab: boolean
  tagline: string | null
}

export interface DashMatches {
  /** My own tags — empty means "fill your profile first". */
  myExpertise: string[]
  myLookingFor: string[]
  /** People whose "looking for" matches what I do. */
  lookingForMe: MatchedPerson[]
  /** People who do what I'm looking for. */
  forMe: MatchedPerson[]
}

const ROW_LIMIT = 400

export async function getDashMatches(supabase: ServerClient, userId: string): Promise<DashMatches> {
  const [expRes, lookRes] = await Promise.all([
    supabase.from('profile_expertise_tags').select('tag').eq('profile_id', userId),
    supabase.from('profile_looking_for_tags').select('tag').eq('profile_id', userId),
  ])
  const myExpertise = canonicalTags(((expRes.data ?? []) as { tag: string }[]).map((r) => r.tag))
  const myLookingFor = canonicalTags(((lookRes.data ?? []) as { tag: string }[]).map((r) => r.tag))

  const [lfRes, exRes] = await Promise.all([
    myExpertise.length
      ? supabase.from('profile_looking_for_tags').select('profile_id, tag').in('tag', queryTags(myExpertise)).neq('profile_id', userId).limit(ROW_LIMIT)
      : Promise.resolve({ data: [] }),
    myLookingFor.length
      ? supabase.from('profile_expertise_tags').select('profile_id, tag').in('tag', queryTags(myLookingFor)).neq('profile_id', userId).limit(ROW_LIMIT)
      : Promise.resolve({ data: [] }),
  ])
  const lookingForMe = rankMatches((lfRes.data ?? []) as TagRow[], myExpertise, userId)
  const forMe = rankMatches((exRes.data ?? []) as TagRow[], myLookingFor, userId)

  const ids = [...new Set([...lookingForMe, ...forMe].map((m) => m.profileId))]
  const people = new Map<string, { username: string; display_name: string | null; avatar_url: string | null; city: string | null }>()
  let extras = new Map<string, { tagline: string | null; openToCollab: boolean }>()
  if (ids.length) {
    const [{ data }, ex] = await Promise.all([
      supabase.from('profiles').select('id, username, display_name, avatar_url, city').in('id', ids),
      getProfileExtras(supabase, ids),
    ])
    extras = ex.byId
    for (const p of (data ?? []) as { id: string; username: string; display_name: string | null; avatar_url: string | null; city: string | null }[]) {
      people.set(p.id, p)
    }
  }
  const withPeople = (list: TagMatch[]): MatchedPerson[] =>
    list.flatMap((m) => {
      const p = people.get(m.profileId)
      if (!p) return []
      const ex = extras.get(m.profileId)
      return [{
        ...m, username: p.username, name: p.display_name?.trim() || p.username, avatarUrl: p.avatar_url, city: p.city,
        openToCollab: ex?.openToCollab ?? false, tagline: ex?.tagline ?? null,
      }]
    })

  return { myExpertise, myLookingFor, lookingForMe: withPeople(lookingForMe), forMe: withPeople(forMe) }
}
