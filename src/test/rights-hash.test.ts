import { describe, it, expect } from 'vitest'
import { canonicalTime, firstBrokenRow, rightsPayload, rightsRowHash, type RightsHashRow } from '@/lib/rightsHash'

/**
 * src/test/rights-hash.test.ts  (v0.11.125 — rights record R-1)
 *
 * The rows below were written by Postgres 16 running db/m029 (two users,
 * a default set twice — once with a note containing "|" — and songs whose
 * titles contain Hebrew and "|"). The site's hash must match the
 * database's byte for byte, or nobody could check the record outside it.
 */

const ROWS: RightsHashRow[] = [
  {
    "id": 7,
    "kind": "default_set",
    "actor_id": "11111111-1111-1111-1111-111111111111",
    "profile_id": "11111111-1111-1111-1111-111111111111",
    "song_id": null,
    "song_title": null,
    "from_type": null,
    "to_type": "B",
    "source": null,
    "reason": null,
    "note": null,
    "prev_hash": null,
    "row_hash": "a5869a63dcb7fdb9906150965b2ccb569c00447653c74d43e89ad7820d9f39d3",
    "created_at": "2026-11-02T08:56:58.320575Z"
  },
  {
    "id": 8,
    "kind": "default_set",
    "actor_id": "11111111-1111-1111-1111-111111111111",
    "profile_id": "11111111-1111-1111-1111-111111111111",
    "song_id": null,
    "song_title": null,
    "from_type": "B",
    "to_type": "C",
    "source": null,
    "reason": "direction",
    "note": "שיניתי כיוון | עם קו",
    "prev_hash": "a5869a63dcb7fdb9906150965b2ccb569c00447653c74d43e89ad7820d9f39d3",
    "row_hash": "7ae476979c175cc7eac2925e31e40900e7e9b1ec62c7a1fa457f47288dc8649e",
    "created_at": "2026-11-02T08:56:58.326556+00:00"
  },
  {
    "id": 9,
    "kind": "song_created",
    "actor_id": "11111111-1111-1111-1111-111111111111",
    "profile_id": "11111111-1111-1111-1111-111111111111",
    "song_id": "aaaaaaaa-0000-0000-0000-000000000001",
    "song_title": "שיר | ראשון",
    "from_type": null,
    "to_type": "C",
    "source": "default",
    "reason": null,
    "note": null,
    "prev_hash": "7ae476979c175cc7eac2925e31e40900e7e9b1ec62c7a1fa457f47288dc8649e",
    "row_hash": "c6dfee993b5d9c45755a7b9f14f80c1a303817cb37cec716b6a49cc4c307fdf3",
    "created_at": "2026-11-02T08:56:58.329819Z"
  },
  {
    "id": 10,
    "kind": "song_created",
    "actor_id": "11111111-1111-1111-1111-111111111111",
    "profile_id": "11111111-1111-1111-1111-111111111111",
    "song_id": "aaaaaaaa-0000-0000-0000-000000000002",
    "song_title": "שיר שני",
    "from_type": null,
    "to_type": "A",
    "source": "chosen",
    "reason": null,
    "note": null,
    "prev_hash": "c6dfee993b5d9c45755a7b9f14f80c1a303817cb37cec716b6a49cc4c307fdf3",
    "row_hash": "313e697523df09394f39af9fb182a0beb31262db3888030925250f633094df94",
    "created_at": "2026-11-02T08:56:58.331565+00:00"
  }
]

describe('rights record hash (mirror of rights_log_hash in m029)', () => {
  it('matches the hash Postgres stored, for every row', async () => {
    for (const row of ROWS) expect(await rightsRowHash(row)).toBe(row.row_hash)
  })

  it('the rows form one chain', async () => {
    expect(await firstBrokenRow(ROWS)).toBeNull()
  })

  it('finds a changed row and a broken link', async () => {
    const changed = ROWS.map((r) => ({ ...r }))
    changed[2].to_type = 'A'
    expect(await firstBrokenRow(changed)).toBe(changed[2].id)
    const unlinked = ROWS.map((r) => ({ ...r }))
    unlinked[3].prev_hash = 'f'.repeat(64)
    expect(await firstBrokenRow(unlinked)).toBe(unlinked[3].id)
  })

  it('a "|" inside a value cannot shift the fields (length prefix)', () => {
    const base = ROWS[1]
    const a = rightsPayload({ ...base, note: 'x|5:y' })
    const b = rightsPayload({ ...base, note: 'x', reason: 'y' })
    expect(a).not.toBe(b)
    expect(rightsPayload({ ...base, note: 'אב' })).toContain('|2:אב')
  })

  it('writes every timestamp spelling as UTC with six fraction digits', () => {
    expect(canonicalTime('2026-11-02T08:56:58.326556+00:00')).toBe('2026-11-02T08:56:58.326556Z')
    expect(canonicalTime('2026-11-02T08:56:58.3265+00:00')).toBe('2026-11-02T08:56:58.326500Z')
    expect(canonicalTime('2026-11-02T08:56:58+00')).toBe('2026-11-02T08:56:58.000000Z')
    expect(canonicalTime('2026-11-02T10:56:58.1+02:00')).toBe('2026-11-02T08:56:58.100000Z')
    expect(canonicalTime('2026-11-02 08:56:58.5Z')).toBe('2026-11-02T08:56:58.500000Z')
    expect(canonicalTime('yesterday')).toBeNull()
  })
})
