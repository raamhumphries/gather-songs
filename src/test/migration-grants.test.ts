/**
 * src/test/migration-grants.test.ts (v0.11.100)
 *
 * From 2026-10-30 Supabase stops granting Data API access to NEW tables
 * in "public" by itself (existing tables keep theirs). A table created
 * after that date without an explicit GRANT answers supabase-js with
 * "permission denied" — e.g. song_versions when the operator runs m021
 * (OT-8), or every table in a fresh project built from schema.sql
 * (OT-3).
 *
 * Rule enforced statically: every CREATE TABLE in db/schema.sql and
 * db/m*.sql is granted to `authenticated` and `service_role` in the same
 * file. (`anon` is a per-table choice — private tables get none.)
 */
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

const DB = path.resolve(__dirname, '../../db')
const files = readdirSync(DB).filter((f) => f === 'schema.sql' || /^m\d+.*\.sql$/.test(f))

/** SQL without `--` comments, so commented-out examples don't count. */
const code = (file: string) => readFileSync(path.join(DB, file), 'utf8').replace(/--.*$/gm, '')

const createdTables = (sql: string) =>
  [...sql.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?(\w+)/gi)].map((m) => m[1])

const granted = (sql: string, table: string, role: string) =>
  new RegExp(`GRANT\\s+[^;]*\\bON\\s+(?:TABLE\\s+)?(?:public\\.)?${table}\\b[^;]*\\bTO\\s+[^;]*\\b${role}\\b`, 'i').test(sql)

describe('Data API grants for every created table', () => {
  it('finds the SQL files', () => {
    expect(files).toContain('schema.sql')
    expect(files).toContain('m021_song_versions.sql')
  })

  for (const file of files) {
    const sql = code(file)
    for (const table of createdTables(sql)) {
      it(`${file}: ${table} is granted to authenticated and service_role`, () => {
        expect(granted(sql, table, 'authenticated')).toBe(true)
        expect(granted(sql, table, 'service_role')).toBe(true)
      })
    }
  }

  it('private tables are never granted to anon', () => {
    const schema = code('schema.sql')
    for (const table of ['profile_private', 'messages', 'notifications']) {
      expect(granted(schema, table, 'anon')).toBe(false)
    }
  })

  it('song versions can be read by guests (public song pages)', () => {
    const m021 = code('m021_song_versions.sql')
    expect(granted(m021, 'song_versions', 'anon')).toBe(true)
    expect(granted(m021, 'song_version_credits', 'anon')).toBe(true)
  })
})
