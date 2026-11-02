import type { ContractType } from '@/t/database'

/**
 * src/lib/rightsRecord.ts  (v0.11.125 — rights record R-1, m029 / OT-16)
 *
 * The contract type is a declared intent, not a contract
 * (docs/design/rights-record.md). Each person has a default (public on
 * the profile); each song has its own type, filled in from the default
 * when the song is created. Every change goes into `rights_log`, which
 * nobody can edit or delete; the database writes the rows itself.
 *
 * Everything here works before m029 runs: the default reads as
 * "not supported", histories are empty, and saving falls back to the
 * old plain update (the caller decides).
 */

// The browser and server Supabase clients share this surface; the query
// builders are loosely typed on purpose (as in lyricsSource.ts).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any; rpc: (fn: string, args?: never) => any }

export const CONTRACT_TYPES: readonly ContractType[] = ['A', 'B', 'C', 'D', 'E']

export function isContractType(value: unknown): value is ContractType {
  return typeof value === 'string' && (CONTRACT_TYPES as readonly string[]).includes(value)
}

/** Why a type changed — stable codes (the CHECK in m029), shown as visible choices. */
export type RightsReason = 'direction' | 'song_changed' | 'role_changed' | 'agreed' | 'mistake' | 'other'

export const PROFILE_REASONS: readonly RightsReason[] = ['direction', 'mistake', 'other']
export const SONG_REASONS: readonly RightsReason[] = ['song_changed', 'role_changed', 'agreed', 'mistake', 'other']

export const RIGHTS_NOTE_MAX = 300

/**
 * A reason is asked when a value that was already set changes. Choosing
 * for the first time needs none.
 */
export function needsReason(saved: ContractType | null, next: ContractType | null): boolean {
  return saved !== null && next !== saved
}

export type RightsKind = 'default_set' | 'song_baseline' | 'song_created' | 'song_type_set' | 'song_deleted'

/** One row of the record, as the screens show it. */
export interface ContractChange {
  id: number
  kind: RightsKind
  at: string
  from: ContractType | null
  to: ContractType | null
  /** song_created only: filled in from the default, or chosen for the song. */
  source: 'default' | 'chosen' | 'baseline' | null
  reason: RightsReason | null
  /** Only on rows the viewer may read in full (their own). */
  note: string | null
  hash: string
  /** v0.11.130 (R-2) — when an outside authority stamped the row, and which. */
  stampedAt: string | null
  stampedBy: string | null
}

interface ChangeRow {
  id: number
  kind?: string
  created_at: string
  from_type: string | null
  to_type: string | null
  source?: string | null
  reason: string | null
  note?: string | null
  row_hash: string
  tsa_at?: string | null
  tsa_provider?: string | null
}

const REASONS = new Set<string>(['direction', 'song_changed', 'role_changed', 'agreed', 'mistake', 'other'])
const SOURCES = new Set<string>(['default', 'chosen', 'baseline'])

export function toChange(row: ChangeRow, kind: RightsKind = 'default_set'): ContractChange {
  return {
    id: Number(row.id),
    kind: (row.kind as RightsKind | undefined) ?? kind,
    at: row.created_at,
    from: isContractType(row.from_type) ? row.from_type : null,
    to: isContractType(row.to_type) ? row.to_type : null,
    source: row.source && SOURCES.has(row.source) ? (row.source as ContractChange['source']) : null,
    reason: row.reason && REASONS.has(row.reason) ? (row.reason as RightsReason) : null,
    note: row.note?.trim() || null,
    hash: row.row_hash,
    stampedAt: row.tsa_at ?? null,
    stampedBy: row.tsa_provider ?? null,
  }
}

export interface ContractDefault {
  /** False until the operator runs m029 (OT-16). */
  supported: boolean
  value: ContractType | null
}

/** A person's default, in its own query (the column may not exist yet). */
export async function getContractDefault(db: Db, profileId: string): Promise<ContractDefault> {
  try {
    const { data, error } = await db.from('profiles').select('default_contract_type').eq('id', profileId).maybeSingle()
    if (error) return { supported: false, value: null }
    const value = (data as { default_contract_type?: unknown } | null)?.default_contract_type
    return { supported: true, value: isContractType(value) ? value : null }
  } catch {
    return { supported: false, value: null }
  }
}

/**
 * A person's default history (newest first). [] before m029.
 * Visitors read it through `contract_default_history()` — without notes.
 * `own` (the viewer is that person) reads their own rows, notes included.
 */
export async function getDefaultHistory(db: Db, profileId: string, own = false): Promise<ContractChange[]> {
  try {
    return await readDefaultHistory(db, profileId, own)
  } catch {
    return []
  }
}

async function readDefaultHistory(db: Db, profileId: string, own: boolean): Promise<ContractChange[]> {
  if (own) {
    const { data, error } = await db
      .from('rights_log')
      .select('id, kind, created_at, from_type, to_type, reason, note, row_hash, tsa_at, tsa_provider')
      .eq('kind', 'default_set')
      .eq('profile_id', profileId)
      .order('id', { ascending: false })
      .limit(50)
    if (!error) return ((data ?? []) as ChangeRow[]).map((r) => toChange(r))
  }
  const { data, error } = await db.rpc('contract_default_history', { p_profile: profileId } as never)
  if (error || !Array.isArray(data)) return []
  return (data as ChangeRow[]).map((r) => toChange(r, 'default_set'))
}

/**
 * A song's record (newest first) — RLS lets only its owner read it (and,
 * from R-3, its collaborators). Null before m029 or when it can't be read.
 */
export async function getSongContractHistory(db: Db, songId: string, limit = 50): Promise<ContractChange[] | null> {
  try {
    const { data, error } = await db
      .from('rights_log')
      .select('id, kind, created_at, from_type, to_type, source, reason, note, row_hash, tsa_at, tsa_provider')
      .eq('song_id', songId)
      .order('id', { ascending: false })
      .limit(limit)
    if (error) return null
    return ((data ?? []) as ChangeRow[]).map((r) => toChange(r))
  } catch {
    return null
  }
}

export interface ChangeInput {
  reason: RightsReason | null
  note: string
}

const noteValue = (note: string) => note.trim().slice(0, RIGHTS_NOTE_MAX) || null

/**
 * v0.11.130 (R-2) — ask the server to stamp the newest record row with a
 * free external timestamp (POST /api/rights/stamp). Fire and forget: the
 * change is already saved; a missed stamp is covered by the next one
 * (each row includes the one before it).
 */
export function requestStamp(): void {
  try {
    void fetch('/api/rights/stamp', { method: 'POST', keepalive: true }).catch(() => {})
  } catch {
    // no fetch here (tests, very old browsers) — nothing to do
  }
}

/** Sets the signed-in person's default (null = none). Throws on failure. */
export async function saveDefaultContract(db: Db, value: ContractType | null, change: ChangeInput): Promise<void> {
  const { error } = await db.rpc('set_my_default_contract', {
    p_type: value, p_reason: change.reason, p_note: noteValue(change.note),
  } as never)
  if (error) throw error
  requestStamp()
}

/** Sets a song's type (owner only — the database checks). Throws on failure. */
export async function saveSongContract(db: Db, songId: string, value: ContractType, change: ChangeInput): Promise<void> {
  const { error } = await db.rpc('set_song_contract_type', {
    p_song: songId, p_type: value, p_reason: change.reason, p_note: noteValue(change.note),
  } as never)
  if (error) throw error
  requestStamp()
}

/**
 * v0.11.130 (R-2) — every field of the viewer's own record rows (oldest
 * first), for "download the record": a person's rows, or one song's.
 * RLS returns only rows the viewer may read. [] when it can't be read.
 */
export async function getRecordRows(db: Db, scope: { profileId: string } | { songId: string }): Promise<Record<string, unknown>[]> {
  try {
    let q = db.from('rights_log').select('*')
    q = 'songId' in scope ? q.eq('song_id', scope.songId) : q.or(`profile_id.eq.${scope.profileId},actor_id.eq.${scope.profileId}`)
    const { data, error } = await q.order('id', { ascending: true }).limit(2000)
    return error ? [] : ((data ?? []) as Record<string, unknown>[])
  } catch {
    return []
  }
}
