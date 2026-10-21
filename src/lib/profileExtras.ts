import type { createClient } from '@/lib/sb/server'

/**
 * src/lib/profileExtras.ts  (v0.11.116, m024 / OT-11)
 *
 * Two profile fields added by m024: a short "about me" line (`tagline`,
 * status-board U-7) and "open to collaborate" (`open_to_collab`).
 *
 * They are read in their own query, never inside the main profile SELECT:
 * before the operator runs m024 the columns don't exist, the query errors,
 * and the rest of the page must still render. `supported` says whether
 * the columns exist (it's false while that query errors).
 */

type ServerClient = Awaited<ReturnType<typeof createClient>>

export const TAGLINE_MAX = 120

export interface ProfileExtra {
  tagline: string | null
  openToCollab: boolean
}

export interface ProfileExtras {
  supported: boolean
  byId: Map<string, ProfileExtra>
}

interface ExtraRow { id: string; tagline: string | null; open_to_collab: boolean | null }

/** The two fields for these profiles. No ids → only checks they exist. */
export async function getProfileExtras(supabase: ServerClient, ids: string[]): Promise<ProfileExtras> {
  const base = supabase.from('profiles').select('id, tagline, open_to_collab')
  const { data, error } = ids.length ? await base.in('id', ids) : await base.limit(1)
  if (error) return { supported: false, byId: new Map() }
  const byId = new Map<string, ProfileExtra>()
  if (ids.length) {
    for (const r of (data ?? []) as ExtraRow[]) {
      byId.set(r.id, { tagline: r.tagline?.trim() || null, openToCollab: r.open_to_collab === true })
    }
  }
  return { supported: true, byId }
}

/** Ids of people open to collaborate, or null when m024 hasn't run. */
export async function getOpenToCollabIds(supabase: ServerClient, limit = 500): Promise<string[] | null> {
  const { data, error } = await supabase.from('profiles').select('id').eq('open_to_collab', true).limit(limit)
  if (error) return null
  return ((data ?? []) as { id: string }[]).map((r) => r.id)
}
