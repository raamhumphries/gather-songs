/**
 * src/test/rights-stamp.test.ts  (v0.11.130 — the rights record, R-2)
 *
 * Pins the free external timestamps (operator, 2026-11-02 — "אישור זמן
 * חינמי"; docs/design/rights-record.md §6):
 *   - the RFC 3161 request is well-formed DER and carries only the hash;
 *   - a real TSA answer (fixtures/tsa-reply.der, made by `openssl ts`) is
 *     read correctly: status, token, the stamped digest and time;
 *   - a stamp is kept only when it's granted, stamps exactly the row's
 *     hash and has a sane time — otherwise the next provider is tried;
 *   - m030 keeps the record append-only: the stamp is written once, only
 *     on the caller's row, never by visitors;
 *   - the downloadable record explains how to check it, without claiming
 *     legal protection.
 *
 * The route itself: rights-stamp-route.test.ts.
 */

import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  TSA_PROVIDERS, buildTimeStampReq, bytesToHex, fromBase64, hexToBytes, parseTimeStampResp, readTstInfo, toBase64,
} from '@/lib/tsa'
import { stampNewestRow } from '@/lib/rightsStamp'
import { buildRecordFile, recordFileName } from '@/lib/recordExport'

const FIXTURE = new Uint8Array(readFileSync(path.join(__dirname, 'fixtures/tsa-reply.der')))
/** The digest fixtures/tsa-reply.der stamps. */
const DIGEST = '7ae476979c175cc7eac2925e31e40900e7e9b1ec62c7a1fa457f47288dc8649e'
/** A refused TimeStampResp: SEQUENCE { PKIStatusInfo { status 2 (rejection) } }. */
const REFUSED = Uint8Array.from([0x30, 0x05, 0x30, 0x03, 0x02, 0x01, 0x02])

describe('tsa — RFC 3161 request', () => {
  it('builds TimeStampReq { v1, sha256 imprint, nonce, certReq TRUE }', () => {
    const nonce = Uint8Array.from([0x81, 2, 3, 4, 5, 6, 7, 8])
    const req = buildTimeStampReq(DIGEST, nonce)
    const hex = bytesToHex(req)
    expect(req[0]).toBe(0x30)
    expect(req[1]).toBe(req.length - 2)
    expect(hex.slice(4, 10)).toBe('020101') // SEQUENCE { version 1, …
    expect(hex).toContain('300d06096086480165030402010500') // sha256 + NULL
    expect(hex).toContain(`0420${DIGEST}`)
    expect(hex).toContain('0209008102030405060708') // nonce, with a leading 0 (top bit set)
    expect(hex.endsWith('0101ff')).toBe(true) // certReq TRUE
  })

  it('refuses anything that is not a SHA-256 hex digest', () => {
    expect(() => buildTimeStampReq('abc', new Uint8Array(8))).toThrow()
    expect(() => buildTimeStampReq('00'.repeat(20), new Uint8Array(8))).toThrow()
    expect(() => hexToBytes('zz')).toThrow()
  })

  it('round-trips base64', () => {
    expect([...fromBase64(toBase64(FIXTURE))]).toEqual([...FIXTURE])
  })

  it('tries FreeTSA first, DigiCert second', () => {
    expect(TSA_PROVIDERS.map((p) => p.name)).toEqual(['FreeTSA', 'DigiCert'])
  })
})

describe('tsa — reading an answer', () => {
  it('reads a granted answer: token, digest, time', () => {
    const answer = parseTimeStampResp(FIXTURE)
    expect(answer.status).toBe(0)
    expect(answer.token).not.toBeNull()
    const info = readTstInfo(answer.token!)
    expect(info.digestHex).toBe(DIGEST)
    expect(Number.isNaN(info.genTime.getTime())).toBe(false)
    expect(info.genTime.getUTCFullYear()).toBeGreaterThanOrEqual(2026)
  })

  it('a refused answer has no token', () => {
    expect(parseTimeStampResp(REFUSED)).toEqual({ status: 2, token: null })
  })

  it('throws on junk', () => {
    expect(() => parseTimeStampResp(Uint8Array.from([0x04, 0x01, 0x00]))).toThrow()
    expect(() => parseTimeStampResp(Uint8Array.from([0x30, 0x7f]))).toThrow()
  })
})

// ── stampNewestRow with a fake database and fake TSAs ────────────────
const GEN_TIME = readTstInfo(parseTimeStampResp(FIXTURE).token!).genTime.getTime()

function fakeDb(row: { id: number; row_hash: string; tsa_token: string | null } | null, opts: { readError?: boolean; rpcError?: boolean; kept?: boolean } = {}) {
  const rpcs: { fn: string; args: Record<string, unknown> }[] = []
  const filters: string[] = []
  const db = {
    from: () => ({
      select: () => ({
        or: (f: string) => {
          filters.push(f)
          return {
            order: () => ({
              limit: async () => (opts.readError ? { data: null, error: { message: 'no table' } } : { data: row ? [row] : [], error: null }),
            }),
          }
        },
      }),
    }),
    rpc: async (fn: string, args: Record<string, unknown>) => {
      rpcs.push({ fn, args })
      return opts.rpcError ? { data: null, error: { message: 'no function' } } : { data: opts.kept ?? true, error: null }
    },
  }
  return { db: db as never as Parameters<typeof stampNewestRow>[0], rpcs, filters }
}

const reply = (body: Uint8Array, ok = true) => new Response(body as unknown as BodyInit, { status: ok ? 200 : 503 })

describe('stampNewestRow', () => {
  const ROW = { id: 41, row_hash: DIGEST, tsa_token: null }

  it('stamps the newest own row and keeps the token', async () => {
    const { db, rpcs, filters } = fakeDb(ROW)
    const calls: { url: string; init: RequestInit }[] = []
    const result = await stampNewestRow(db, 'u1', async (url, init) => { calls.push({ url, init }); return reply(FIXTURE) }, GEN_TIME)
    expect(result).toEqual({ status: 'stamped', provider: 'FreeTSA', at: new Date(GEN_TIME).toISOString() })
    expect(filters).toEqual(['profile_id.eq.u1,actor_id.eq.u1'])
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe('https://freetsa.org/tsr')
    expect((calls[0].init.headers as Record<string, string>)['Content-Type']).toBe('application/timestamp-query')
    // only the hash leaves the site
    expect(bytesToHex(calls[0].init.body as unknown as Uint8Array)).toContain(DIGEST)
    expect(rpcs).toHaveLength(1)
    expect(rpcs[0].fn).toBe('attach_rights_timestamp')
    expect(rpcs[0].args).toMatchObject({ p_id: 41, p_provider: 'FreeTSA', p_at: new Date(GEN_TIME).toISOString() })
    expect([...fromBase64(rpcs[0].args.p_token as string)]).toEqual([...parseTimeStampResp(FIXTURE).token!])
  })

  it('falls back to DigiCert when FreeTSA fails', async () => {
    const { db, rpcs } = fakeDb(ROW)
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('timeout'))
      .mockResolvedValueOnce(reply(FIXTURE))
    const result = await stampNewestRow(db, 'u1', fetchMock, GEN_TIME)
    expect(result).toMatchObject({ status: 'stamped', provider: 'DigiCert' })
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(['https://freetsa.org/tsr', 'http://timestamp.digicert.com'])
    expect(rpcs[0].args.p_provider).toBe('DigiCert')
  })

  it('does not keep a stamp of another hash', async () => {
    const { db, rpcs } = fakeDb({ ...ROW, row_hash: 'ab'.repeat(32) })
    const result = await stampNewestRow(db, 'u1', async () => reply(FIXTURE), GEN_TIME)
    expect(result).toEqual({ status: 'unavailable' })
    expect(rpcs).toHaveLength(0)
  })

  it('does not keep a stamp whose time is far from now', async () => {
    const { db, rpcs } = fakeDb(ROW)
    const result = await stampNewestRow(db, 'u1', async () => reply(FIXTURE), GEN_TIME + 3 * 24 * 60 * 60 * 1000)
    expect(result).toEqual({ status: 'unavailable' })
    expect(rpcs).toHaveLength(0)
  })

  it('a refused or failed answer tries the next one, then gives up', async () => {
    const { db, rpcs } = fakeDb(ROW)
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(reply(REFUSED))
      .mockResolvedValueOnce(reply(new Uint8Array(), false))
    expect(await stampNewestRow(db, 'u1', fetchMock, GEN_TIME)).toEqual({ status: 'unavailable' })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(rpcs).toHaveLength(0)
  })

  it('nothing to stamp / already stamped — no request goes out', async () => {
    const fetchMock = vi.fn()
    expect(await stampNewestRow(fakeDb(null).db, 'u1', fetchMock)).toEqual({ status: 'nothing' })
    expect(await stampNewestRow(fakeDb({ ...ROW, tsa_token: 'x' }).db, 'u1', fetchMock)).toEqual({ status: 'already' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('before m029 / m030: unsupported, nothing breaks', async () => {
    const fetchMock = vi.fn()
    expect(await stampNewestRow(fakeDb(ROW, { readError: true }).db, 'u1', fetchMock)).toEqual({ status: 'unsupported' })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(await stampNewestRow(fakeDb(ROW, { rpcError: true }).db, 'u1', async () => reply(FIXTURE), GEN_TIME)).toEqual({ status: 'unsupported' })
  })

  it('a row stamped meanwhile (the RPC keeps nothing) reads as already', async () => {
    expect(await stampNewestRow(fakeDb(ROW, { kept: false }).db, 'u1', async () => reply(FIXTURE), GEN_TIME)).toEqual({ status: 'already' })
  })
})

// ── the downloadable record ──────────────────────────────────────────
describe('download the record', () => {
  const now = new Date('2026-11-02T10:00:00Z')

  it('carries the rows, the hash formula and how to check a stamp', () => {
    const rows = [{ id: 1, row_hash: DIGEST, tsa_token: toBase64(FIXTURE) }]
    const file = buildRecordFile(rows, { profileId: 'p1' }, now)
    expect(file.format).toBe('gather-songs-rights-record-v1')
    expect(file.scope).toEqual({ profile_id: 'p1' })
    expect(file.rows).toBe(rows)
    expect(file.hash_formula.text).toContain('gs-rights-v1')
    expect(file.how_to_verify.en.join(' ')).toContain('openssl ts -verify -digest <row_hash>')
    expect(file.how_to_verify.he.join(' ')).toContain('openssl ts -verify')
    expect(Object.keys(file.tsa_certificates)).toEqual(['FreeTSA', 'DigiCert'])
    expect(file.tsa_certificates.FreeTSA.ca).toBe('https://freetsa.org/files/cacert.pem')
  })

  it('says it is not a contract or legal protection — and never claims protection', () => {
    const file = buildRecordFile([], { songId: 's1' }, now)
    expect(file.how_to_verify.en[0]).toContain('not legal protection, and not a contract')
    expect(file.how_to_verify.he[0]).toContain('לא חוזה ולא הגנה משפטית')
    expect(JSON.stringify(file)).not.toMatch(/legally binding|protects you|מגן עליך|מחייב משפטית/)
  })

  it('names the file by day (and song)', () => {
    expect(recordFileName({ profileId: 'p1' }, now)).toBe('gather-songs-record-2026-11-02.json')
    expect(recordFileName({ songId: '12345678-aaaa' }, now)).toBe('gather-songs-record-song-12345678-2026-11-02.json')
  })
})

// ── m030 ─────────────────────────────────────────────────────────────
describe('m030 — keeping stamps', () => {
  const sql = readFileSync(path.join(__dirname, '../../db/m030_rights_timestamps.sql'), 'utf8')
  const code = sql.replace(/--.*$/gm, '')

  it('runs as one transaction, re-runnable', () => {
    expect(code).toMatch(/BEGIN;[\s\S]*COMMIT;/)
    expect(code).toContain('CREATE OR REPLACE FUNCTION public.attach_rights_timestamp')
    expect(code).toContain('DROP FUNCTION IF EXISTS public.contract_default_history(UUID)')
  })

  it('writes a stamp once, only on the caller\'s own row', () => {
    const fn = code.slice(code.indexOf('attach_rights_timestamp('), code.indexOf('REVOKE ALL'))
    expect(fn).toContain('SECURITY DEFINER')
    expect(fn).toContain('SET search_path = public, pg_temp')
    expect(fn).toContain('auth.uid() IS NULL')
    expect(fn).toContain('tsa_token IS NULL')
    expect(fn).toContain('(profile_id = auth.uid() OR actor_id = auth.uid())')
    // touches only the stamp columns (m029's guard allows nothing else)
    expect(fn).toMatch(/SET tsa_provider = p_provider, tsa_token = p_token, tsa_at = p_at\s+WHERE/)
  })

  it('visitors can read stamps but never write them', () => {
    expect(code).toMatch(/REVOKE ALL ON FUNCTION public\.attach_rights_timestamp\([^)]*\) FROM PUBLIC;/)
    expect(code).toMatch(/REVOKE ALL ON FUNCTION public\.attach_rights_timestamp\([^)]*\) FROM anon;/)
    expect(code).toMatch(/GRANT EXECUTE ON FUNCTION public\.attach_rights_timestamp\([^)]*\) TO authenticated;/)
    expect(code).not.toMatch(/GRANT EXECUTE ON FUNCTION public\.attach_rights_timestamp\([^)]*\) TO anon/)
    expect(code).toMatch(/RETURNS TABLE \([^)]*tsa_at TIMESTAMPTZ, tsa_provider TEXT\)/)
    expect(code).toContain('GRANT EXECUTE ON FUNCTION public.contract_default_history(UUID) TO anon;')
  })
})
