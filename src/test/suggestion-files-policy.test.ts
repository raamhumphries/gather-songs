/**
 * src/test/suggestion-files-policy.test.ts  (v0.11.147 — SEC-2, m035)
 *
 * Guards the hole closed by `db/m035_suggestion_files_privacy.sql`: the read
 * policy on the `suggestion-files` bucket was `auth.uid() IS NOT NULL`, so any
 * signed-in member could read — and list — every attachment, including those
 * on private songs and on deleted suggestions.
 *
 * Replays every `CREATE POLICY` / `DROP POLICY` on `storage.objects` in install
 * order (schema.sql, pol.sql, then m001 … mNNN) and checks the policies that
 * are live at the end. Static, like migration-idempotency.test.ts: it proves
 * what the files say, not what the live database holds (OT-26 checks that).
 */

import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

const DB_DIR = path.resolve(__dirname, '../../db')

function installOrder(): string[] {
  const migrations = readdirSync(DB_DIR)
    .filter(f => /^m\d{3}.*\.sql$/.test(f))
    .sort()
  return ['schema.sql', 'pol.sql', ...migrations]
}

interface Policy { name: string; cmd: string; body: string; file: string }

function livePolicies(): Map<string, Policy> {
  const live = new Map<string, Policy>()
  for (const file of installOrder()) {
    const sql = readFileSync(path.join(DB_DIR, file), 'utf-8').replace(/--.*$/gm, '')
    for (const stmt of sql.split(';')) {
      const drop = stmt.match(/DROP\s+POLICY\s+(?:IF\s+EXISTS\s+)?"([^"]+)"\s+ON\s+storage\.objects/i)
      if (drop) live.delete(drop[1])
      const create = stmt.match(/CREATE\s+POLICY\s+"([^"]+)"\s+ON\s+storage\.objects\s+FOR\s+(\w+)/i)
      if (create) live.set(create[1], { name: create[1], cmd: create[2].toUpperCase(), body: stmt, file })
    }
  }
  return live
}

const suggestionReads = () =>
  [...livePolicies().values()].filter(
    p => p.cmd === 'SELECT' && /bucket_id\s*=\s*'suggestion-files'/.test(p.body),
  )

describe('suggestion-files read policy (SEC-2)', () => {
  it('the blanket "any signed-in member" policy is gone', () => {
    expect(livePolicies().has('suggestion_files_select_authenticated')).toBe(false)
  })

  it('exactly one read policy is live for the bucket', () => {
    expect(suggestionReads().map(p => p.name)).toEqual(['suggestion_files_select_visible'])
  })

  it('it lets the uploader read their own folder', () => {
    const [p] = suggestionReads()
    expect(p.body).toMatch(/storage\.foldername\(objects\.name\)\)\[1\]\s*=\s*auth\.uid\(\)::TEXT/i)
  })

  it('otherwise it requires a visible, non-deleted suggestion — the row policy\'s rule', () => {
    const [p] = suggestionReads()
    expect(p.body).toMatch(/public\.song_suggestions/)
    expect(p.body).toMatch(/s\.file_path\s*=\s*objects\.name/)
    // file_path is member-written: the file must also sit in the author's folder.
    expect(p.body).toMatch(/storage\.foldername\(objects\.name\)\)\[1\]\s*=\s*s\.author_id::TEXT/i)
    expect(p.body).toMatch(/s\.is_deleted\s*=\s*FALSE/i)
    expect(p.body).toMatch(/so\.is_public\s*=\s*TRUE\s+OR\s+so\.owner_id\s*=\s*auth\.uid\(\)/i)
  })

  it('guests still read nothing', () => {
    const [p] = suggestionReads()
    expect(p.body).toMatch(/TO\s+authenticated/i)
    expect(p.body).toMatch(/auth\.uid\(\)\s+IS\s+NOT\s+NULL/i)
  })
})
