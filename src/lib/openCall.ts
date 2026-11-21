/**
 * src/lib/openCall.ts  (v0.11.118 — the operator's pick #7)
 *
 * An open call on a song ("קול קורא"): the owner says who they're looking
 * for — 1 to 3 roles picked from visible choices, plus an optional short
 * note (the operator's rule: free text only in notes). Stored on the song
 * (m025: `open_call_roles`, `open_call_note`, `open_call_at`).
 *
 * The roles are words from the profile expertise list, so an open call
 * matches people's expertise directly ("open calls for you" on the
 * dashboard) and links to partner search (`/net?expertise=…`).
 *
 * Before m025 runs the columns don't exist: every read here goes through
 * its own query and reports `supported: false` instead of failing.
 */
import type { createClient } from '@/lib/sb/server'
import type { MapOpenCall } from '@/t/database'
import { canonicalTag, canonicalTags } from '@/lib/constants'
import { queryTags } from '@/lib/matching'
import { withCoverColumns } from '@/lib/covers/choice'

type Client = Pick<Awaited<ReturnType<typeof createClient>>, 'from'>

export const OPEN_CALL_MAX_ROLES = 3
export const OPEN_CALL_NOTE_MAX = 200
export const OPEN_CALLS_FOR_ME_LIMIT = 6
export const MAP_OPEN_CALLS_LIMIT = 300

/**
 * The roles offered, grouped like the expertise list. Only roles that
 * work on a song — the marketing and business roles stay in partner
 * search.
 */
export const OPEN_CALL_ROLE_GROUPS: ReadonlyArray<{ key: 'create' | 'play' | 'produce' | 'visual'; roles: readonly string[] }> = [
  { key: 'create', roles: ['זמר/זמרת', 'זמר/ת בק-וקאל', 'כותב/ת מילים', 'מלחין/ית', 'מחבר/ת שירים'] },
  { key: 'play', roles: ['גיטריסט/ית', 'פסנתרן/ית', 'מתופף/ת', 'בסיסט/ית', 'כנר/ית', 'נגן/ית קלידים', 'אמן/ית ביטים', 'נגן/ית ססיון'] },
  { key: 'produce', roles: ['מפיק/ה מוזיקלי/ת', 'מעבד/ת', 'מיקסר/ת', 'מאסטרינג', 'מהנדס/ת אולפן', 'ווקאל קואצ\'', 'רמיקסר/ת'] },
  { key: 'visual', roles: ['מעצב/ת קאבר', 'במאי/ת קליפ', 'עורך/ת וידאו'] },
]

export const OPEN_CALL_ROLES: readonly string[] = OPEN_CALL_ROLE_GROUPS.flatMap((g) => g.roles)

export interface OpenCall {
  roles: string[]
  note: string | null
  /** When it was published (ISO), null if unknown. */
  since: string | null
}

export interface OpenCallRow {
  open_call_roles?: string[] | null
  open_call_note?: string | null
  open_call_at?: string | null
}

/** The open call on a song row, or null when there is none (or before m025). */
export function readOpenCall(row: OpenCallRow | null | undefined): OpenCall | null {
  const roles = canonicalTags((row?.open_call_roles ?? []).filter((r) => typeof r === 'string' && r.trim()))
    .slice(0, OPEN_CALL_MAX_ROLES)
  if (!roles.length) return null
  const note = row?.open_call_note?.trim() || null
  return { roles, note, since: row?.open_call_at ?? null }
}

/** Picks or unpicks a role; a 4th role is ignored. */
export function toggleRole(roles: string[], role: string): string[] {
  if (roles.includes(role)) return roles.filter((r) => r !== role)
  return roles.length >= OPEN_CALL_MAX_ROLES ? roles : [...roles, role]
}

/** The update that publishes (or, with no roles, removes) a call. */
export function openCallUpdate(roles: string[], note: string, now = new Date()): Required<OpenCallRow> {
  const picked = canonicalTags(roles).slice(0, OPEN_CALL_MAX_ROLES)
  if (!picked.length) return { open_call_roles: null, open_call_note: null, open_call_at: null }
  return {
    open_call_roles: picked,
    open_call_note: note.trim().slice(0, OPEN_CALL_NOTE_MAX) || null,
    open_call_at: now.toISOString(),
  }
}

/** The roles of a call that match my expertise, in the call's order. */
export function matchedRoles(call: OpenCall, myExpertise: string[]): string[] {
  const mine = new Set(canonicalTags(myExpertise))
  return call.roles.filter((r) => mine.has(canonicalTag(r)))
}

/**
 * A Postgres array literal with every element quoted — postgrest-js joins
 * array filter values without quoting, and the roles hold spaces, "/" and
 * an apostrophe.
 */
export function pgArray(values: string[]): string {
  return `{${values.map((v) => `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`).join(',')}}`
}

/** True once m025 has run (the column can be read). */
export async function openCallSupported(supabase: Client): Promise<boolean> {
  try {
    const { error } = await supabase.from('songs').select('open_call_roles').limit(1)
    return !error
  } catch {
    return false
  }
}

/** The song page: is the feature there, and the song's call. */
export async function getSongOpenCall(supabase: Client, songId: string): Promise<{ supported: boolean; call: OpenCall | null }> {
  try {
    const { data, error } = await supabase
      .from('songs')
      .select('open_call_roles, open_call_note, open_call_at')
      .eq('id', songId)
      .maybeSingle()
    if (error) return { supported: false, call: null }
    return { supported: true, call: readOpenCall(data as OpenCallRow | null) }
  } catch {
    return { supported: false, call: null }
  }
}

export interface OpenCallSong {
  id: string
  title: string
  coverUrl: string | null
  /** v0.11.132 — for the generated cover when there is no `coverUrl`. */
  genre?: string | null
  /** v0.11.133 — the owner's cover choice (m031); absent before it. */
  coverStyle?: string | null
  coverVariant?: number | null
  ownerName: string
  ownerUsername: string | null
  call: OpenCall
  /** The call's roles that match my expertise. */
  matched: string[]
}

/**
 * The dashboard: other people's public songs whose open call asks for one
 * of my roles, newest first. null before m025; [] when nothing matches or
 * I haven't picked any expertise.
 */
export async function getOpenCallsFor(supabase: Client, userId: string, myExpertise: string[]): Promise<OpenCallSong[] | null> {
  const wanted = queryTags(myExpertise)
  try {
    if (!wanted.length) return (await openCallSupported(supabase)) ? [] : null
    const { data, error } = await withCoverColumns((extra) => supabase
      .from('songs')
      .select(`id, title, cover_url, genre${extra}, open_call_roles, open_call_note, open_call_at, profiles:owner_id (username, display_name)`)
      .eq('is_public', true)
      .neq('owner_id', userId)
      .overlaps('open_call_roles', pgArray(wanted))
      .order('open_call_at', { ascending: false })
      .limit(OPEN_CALLS_FOR_ME_LIMIT))
    if (error) return null
    type Row = OpenCallRow & {
      id: string
      title: string
      cover_url: string | null
      genre?: string | null
      cover_style?: string | null
      cover_variant?: number | null
      profiles: { username: string | null; display_name: string | null } | null
    }
    return ((data ?? []) as unknown as Row[]).flatMap((row) => {
      const call = readOpenCall(row)
      if (!call) return []
      return [{
        id: row.id,
        title: row.title,
        coverUrl: row.cover_url,
        genre: row.genre,
        ...(row.cover_style !== undefined ? { coverStyle: row.cover_style, coverVariant: row.cover_variant ?? 0 } : {}),
        ownerName: row.profiles?.display_name || row.profiles?.username || '',
        ownerUsername: row.profiles?.username ?? null,
        call,
        matched: matchedRoles(call, myExpertise),
      }]
    })
  } catch {
    return null
  }
}

/**
 * v0.11.119 — the map: open calls on public songs, grouped by owner,
 * newest first. null before m025.
 */
export async function getOpenCallsByOwner(supabase: Client): Promise<Map<string, MapOpenCall[]> | null> {
  try {
    const { data, error } = await supabase
      .from('songs')
      .select('id, title, owner_id, open_call_roles, open_call_note, open_call_at')
      .eq('is_public', true)
      .not('open_call_roles', 'is', null)
      .order('open_call_at', { ascending: false })
      .limit(MAP_OPEN_CALLS_LIMIT)
    if (error) return null
    const byOwner = new Map<string, MapOpenCall[]>()
    for (const row of (data ?? []) as unknown as Array<OpenCallRow & { id: string; title: string; owner_id: string }>) {
      const call = readOpenCall(row)
      if (!call) continue
      const list = byOwner.get(row.owner_id) ?? []
      list.push({ songId: row.id, title: row.title, roles: call.roles })
      byOwner.set(row.owner_id, list)
    }
    return byOwner
  } catch {
    return null
  }
}
