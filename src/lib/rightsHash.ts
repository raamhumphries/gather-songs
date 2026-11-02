/**
 * src/lib/rightsHash.ts  (v0.11.125 — rights record R-1)
 *
 * The rights record's hash, computed the same way as the database
 * (`rights_log_hash()` in db/m029_rights_record.sql), so anyone holding
 * the rows can check the chain without the site: every row's `row_hash`
 * is SHA-256 of its own fields plus the previous row's hash. Changing an
 * old row changes its hash and breaks every row after it.
 *
 * The text that is hashed: "gs-rights-v1", then each field as
 * "<length>:<value>" ("-" for a missing value), joined with "|". The
 * length counts characters (code points), like Postgres `char_length`.
 * Time is UTC with microseconds: 2026-11-02T08:56:58.326556Z.
 *
 * Locked against rows written by Postgres: src/test/rights-hash.test.ts.
 */

export interface RightsHashRow {
  id?: number
  created_at: string
  kind: string
  actor_id: string | null
  profile_id: string
  song_id: string | null
  song_title: string | null
  from_type: string | null
  to_type: string | null
  source: string | null
  reason: string | null
  note: string | null
  prev_hash: string | null
  row_hash?: string
}

const ISO = /^(\d{4}-\d\d-\d\d)[T ](\d\d:\d\d:\d\d)(?:\.(\d{1,6}))?(Z|[+-]\d\d(?::?\d\d)?)$/

/**
 * Any timestamp the database or the Data API returns, written as UTC
 * with exactly six fraction digits. Postgres drops trailing zeros and
 * may use an offset; JavaScript dates keep only milliseconds — so the
 * fraction is carried as text. Null when it isn't a timestamp.
 */
export function canonicalTime(value: string): string | null {
  const m = ISO.exec(value.trim())
  if (!m) return null
  const zone = m[4] === 'Z' ? 'Z' : m[4].length === 3 ? `${m[4]}:00` : m[4].replace(/^([+-]\d\d)(\d\d)$/, '$1:$2')
  const whole = new Date(`${m[1]}T${m[2]}${zone}`)
  if (Number.isNaN(whole.getTime())) return null
  return `${whole.toISOString().slice(0, 19)}.${(m[3] ?? '').padEnd(6, '0')}Z`
}

const field = (v: string | null | undefined) => (v === null || v === undefined ? '-' : `${[...v].length}:${v}`)

/** The exact text the database hashes for this row. */
export function rightsPayload(row: RightsHashRow): string {
  const at = canonicalTime(row.created_at)
  if (!at) throw new Error(`not a timestamp: ${row.created_at}`)
  return [
    'gs-rights-v1',
    field(row.prev_hash),
    field(at),
    field(row.kind),
    field(row.actor_id),
    field(row.profile_id),
    field(row.song_id),
    field(row.song_title),
    field(row.from_type),
    field(row.to_type),
    field(row.source),
    field(row.reason),
    field(row.note),
  ].join('|')
}

/** SHA-256 of the row (hex), as stored in `row_hash`. */
export async function rightsRowHash(row: RightsHashRow): Promise<string> {
  const bytes = new TextEncoder().encode(rightsPayload(row))
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Checks a run of consecutive rows (oldest first): each row's hash
 * matches its fields, and each row points at the one before it. Returns
 * the id (or index) of the first row that doesn't, or null when all do.
 * A run may start anywhere — its first `prev_hash` is taken as given.
 */
export async function firstBrokenRow(rows: RightsHashRow[]): Promise<number | null> {
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]
    if (i > 0 && row.prev_hash !== rows[i - 1].row_hash) return row.id ?? i
    if ((await rightsRowHash(row)) !== row.row_hash) return row.id ?? i
  }
  return null
}
