import { TSA_PROVIDERS, buildTimeStampReq, parseTimeStampResp, readTstInfo, toBase64 } from '@/lib/tsa'

/**
 * src/lib/rightsStamp.ts  (v0.11.130 — the rights record, R-2)
 *
 * Stamps the signed-in person's newest rights_log row with a free RFC 3161
 * timestamp (FreeTSA, then DigiCert). Because every row includes the one
 * before it, this also covers all of their earlier rows — and everyone's
 * rows before it in the chain. Called by POST /api/rights/stamp right after
 * a change is saved.
 *
 * Only the row's hash goes to the TSA. The answer is kept only if it is
 * granted, stamps exactly that hash, and its time is within a day of now;
 * then `attach_rights_timestamp` (m030) stores it — once, and only on the
 * caller's own row. Natural limit on use: a row is stamped once, and rows
 * only appear when something really changes.
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: string) => any; rpc: (fn: string, args?: never) => any }
type Fetch = (url: string, init: RequestInit) => Promise<Response>

export type StampResult =
  | { status: 'stamped'; provider: string; at: string }
  | { status: 'nothing' | 'already' | 'unsupported' | 'unavailable' }

const DAY = 24 * 60 * 60 * 1000

export async function stampNewestRow(db: Db, userId: string, doFetch: Fetch = fetch, now = Date.now()): Promise<StampResult> {
  const { data, error } = await db
    .from('rights_log')
    .select('id, row_hash, tsa_token')
    .or(`profile_id.eq.${userId},actor_id.eq.${userId}`)
    .order('id', { ascending: false })
    .limit(1)
  if (error) return { status: 'unsupported' }
  const row = (data ?? [])[0] as { id: number; row_hash: string; tsa_token: string | null } | undefined
  if (!row) return { status: 'nothing' }
  if (row.tsa_token) return { status: 'already' }

  for (const p of TSA_PROVIDERS) {
    try {
      const nonce = crypto.getRandomValues(new Uint8Array(8))
      const res = await doFetch(p.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/timestamp-query' },
        body: buildTimeStampReq(row.row_hash, nonce) as unknown as BodyInit,
        signal: AbortSignal.timeout(8000),
      })
      if (!res.ok) continue
      const answer = parseTimeStampResp(new Uint8Array(await res.arrayBuffer()))
      if (!answer.token) continue
      const info = readTstInfo(answer.token)
      if (info.digestHex !== row.row_hash || Math.abs(info.genTime.getTime() - now) > DAY) continue
      const { data: kept, error: rpcError } = await db.rpc('attach_rights_timestamp', {
        p_id: row.id, p_provider: p.name, p_token: toBase64(answer.token), p_at: info.genTime.toISOString(),
      } as never)
      if (rpcError) return { status: 'unsupported' } // m030 not run yet
      return kept ? { status: 'stamped', provider: p.name, at: info.genTime.toISOString() } : { status: 'already' }
    } catch {
      // try the next provider
    }
  }
  return { status: 'unavailable' }
}
