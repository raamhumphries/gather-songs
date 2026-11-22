/**
 * src/test/storage-room.test.ts  (v0.11.135)
 *
 * The storage capacity check (db/m032_storage_capacity.sql + src/lib/storageRoom.ts).
 * The operator's rule: a member hears nothing while their file fits, and
 * the operator is told before the space runs out. So the client check must
 * never block by mistake, and the SQL must keep its shape: TRUE/FALSE only,
 * SECURITY DEFINER with a pinned search_path, members only (no guests),
 * alerts at 70% / 90% / refused, failures answer "room".
 * (The behaviour itself was run on Postgres 16 — see the changelog.)
 */
import { describe, it, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { checkStorageRoom, uploadBytes, STORAGE_FULL_KEY } from '@/lib/storageRoom'

const client = (impl: () => Promise<{ data: unknown; error: unknown }>) => {
  const rpc = vi.fn(impl)
  return { rpc, c: { rpc: rpc as never } }
}

describe('checkStorageRoom', () => {
  it('only an explicit false from the database is "full"', async () => {
    const { c, rpc } = client(async () => ({ data: false, error: null }))
    expect(await checkStorageRoom(c, 1234.2)).toBe('full')
    expect(rpc).toHaveBeenCalledWith('storage_room', { p_bytes: 1235 })
  })

  it('true → ok', async () => {
    const { c } = client(async () => ({ data: true, error: null }))
    expect(await checkStorageRoom(c, 10)).toBe('ok')
  })

  it('never blocks by mistake: an error, a throw, odd data → ok', async () => {
    expect(await checkStorageRoom(client(async () => ({ data: null, error: { code: 'PGRST202' } })).c, 10)).toBe('ok')
    expect(await checkStorageRoom(client(async () => { throw new Error('offline') }).c, 10)).toBe('ok')
    expect(await checkStorageRoom(client(async () => ({ data: 'false', error: null })).c, 10)).toBe('ok')
    expect(await checkStorageRoom({} as never, 10)).toBe('ok')
  })

  it('no bytes → no call at all', async () => {
    const { c, rpc } = client(async () => ({ data: false, error: null }))
    expect(await checkStorageRoom(c, 0)).toBe('ok')
    expect(await checkStorageRoom(c, NaN)).toBe('ok')
    expect(rpc).not.toHaveBeenCalled()
  })

  it('uploadBytes adds only real files', () => {
    expect(uploadBytes({ size: 10 }, null, undefined, false, { size: 5 })).toBe(15)
    expect(uploadBytes({ size: -1 }, { size: NaN })).toBe(0)
  })

  it('the member message exists in Hebrew and English', () => {
    const csv = readFileSync(path.resolve(__dirname, '../i18n/translations.csv'), 'utf8')
    const line = csv.split('\n').find((l) => l.startsWith(`${STORAGE_FULL_KEY},`))
    expect(line).toBeTruthy()
    expect(line).toContain('נסה/י שוב מאוחר יותר')
    expect(line).toContain('try again later')
  })
})

describe('m032 — storage_room() shape', () => {
  const sql = readFileSync(path.resolve(__dirname, '../../db/m032_storage_capacity.sql'), 'utf8').replace(/--.*$/gm, '')
  const fn = sql.slice(sql.indexOf('CREATE OR REPLACE FUNCTION public.storage_room'))

  it('is SECURITY DEFINER with a pinned search_path and answers a boolean', () => {
    expect(fn).toMatch(/RETURNS BOOLEAN\s+LANGUAGE plpgsql\s+SECURITY DEFINER\s+SET search_path = public, pg_temp/)
  })

  it('members only: revoked from PUBLIC and anon, granted to authenticated', () => {
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.storage_room\(BIGINT\) FROM PUBLIC;/)
    expect(sql).toMatch(/REVOKE ALL ON FUNCTION public\.storage_room\(BIGINT\) FROM anon;/)
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.storage_room\(BIGINT\) TO authenticated;/)
  })

  it('room = used + bytes ≤ limit − reserve; alerts at 70% and 90%', () => {
    expect(fn).toContain('has_room  := projected <= cfg.limit_bytes - cfg.reserve_bytes;')
    expect(fn).toContain('projected * 10 >= cfg.limit_bytes * 9')
    expect(fn).toContain('projected * 10 >= cfg.limit_bytes * 7')
    expect(fn).toContain("'storage_warning'")
  })

  it('a failure inside answers "room", never blocks', () => {
    expect(fn).toMatch(/EXCEPTION\s+WHEN OTHERS THEN\s+RAISE WARNING[^;]+;\s+RETURN TRUE;/)
  })

  it('the settings table has RLS on and no policies (nobody reads it through the API)', () => {
    expect(sql).toContain('ALTER TABLE public.site_capacity ENABLE ROW LEVEL SECURITY;')
    expect(sql).not.toMatch(/CREATE POLICY/i)
  })
})
