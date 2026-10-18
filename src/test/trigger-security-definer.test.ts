/**
 * src/test/trigger-security-definer.test.ts  (v0.11.89 — status-board U-3a)
 *
 * Guards the bug fixed by `db/m019_fix_rating_stats_and_profile_cover.sql`:
 * a trigger function that writes to ANOTHER table runs with the privileges
 * of whoever fired the trigger. When that write targets a row owned by a
 * different user (a song's rating average, a profile's review count, a
 * notification for someone else), owner-only RLS filters it out — on
 * UPDATE silently, with no error. Ratings were stored but their averages
 * never changed, for creators and songs alike, until m019.
 *
 * The rule pinned here: every `RETURNS TRIGGER` function whose body runs
 * an INSERT / UPDATE / DELETE statement must, in its LATEST definition
 * (files applied in install order: schema.sql, then m001 … mNNN), be
 * `SECURITY DEFINER` with a pinned `SET search_path` (a SECURITY DEFINER
 * function without one can be hijacked through the caller's search_path —
 * see m003).
 *
 * Trigger functions that only modify NEW (updated_at, the m009 lock) run
 * no statements and are out of scope.
 */

import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

const DB_DIR = path.resolve(__dirname, '../../db')

/** schema.sql first, then migrations in numeric order. */
function installOrder(): string[] {
  const migrations = readdirSync(DB_DIR)
    .filter(f => /^m\d{3}.*\.sql$/.test(f))
    .sort()
  return ['schema.sql', ...migrations]
}

interface FnDef { name: string; header: string; body: string; file: string }

/** Every `CREATE [OR REPLACE] FUNCTION … $tag$ body $tag$` in a file. */
function functionDefs(file: string): FnDef[] {
  const sql = readFileSync(path.join(DB_DIR, file), 'utf-8').replace(/--.*$/gm, '')
  const defs: FnDef[] = []
  const re = /CREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(?:public\.)?(\w+)\s*\(/gi
  for (let m = re.exec(sql); m; m = re.exec(sql)) {
    const rest = sql.slice(m.index)
    const open = rest.match(/\$(\w*)\$/)
    if (!open || open.index === undefined) continue
    const tag = open[0]
    const bodyStart = open.index + tag.length
    const bodyEnd = rest.indexOf(tag, bodyStart)
    if (bodyEnd === -1) continue
    // Attributes may sit before the body (LANGUAGE … SECURITY DEFINER AS $$)
    // or after it ($$ LANGUAGE plpgsql SECURITY DEFINER;) — keep both.
    const tailEnd = rest.indexOf(';', bodyEnd + tag.length)
    const header = rest.slice(0, open.index) + ' ' + rest.slice(bodyEnd + tag.length, tailEnd === -1 ? undefined : tailEnd)
    defs.push({ name: m[1].toLowerCase(), header, body: rest.slice(bodyStart, bodyEnd), file })
  }
  return defs
}

/** Latest definition per function name, in install order. */
function latestDefinitions(): Map<string, FnDef> {
  const latest = new Map<string, FnDef>()
  for (const file of installOrder()) {
    for (const def of functionDefs(file)) latest.set(def.name, def)
  }
  return latest
}

const WRITES = /\b(INSERT\s+INTO|UPDATE\s+[\w.]+\s+(?:AS\s+\w+\s+)?SET|DELETE\s+FROM)\b/i

describe('cross-table trigger functions are SECURITY DEFINER (U-3a)', () => {
  const latest = latestDefinitions()
  const writers = [...latest.values()].filter(
    d => /RETURNS\s+TRIGGER/i.test(d.header) && WRITES.test(d.body),
  )

  it('finds the trigger functions it is meant to guard', () => {
    const names = writers.map(w => w.name)
    // The two fixed by m019 — if the parser stops seeing them, this test
    // would pass vacuously.
    expect(names).toContain('update_song_rating_stats')
    expect(names).toContain('update_creator_review_stats')
    expect(writers.length).toBeGreaterThanOrEqual(4)
  })

  it.each(writers.map(w => [w.name, w] as const))(
    '%s is SECURITY DEFINER with a pinned search_path',
    (_name, def) => {
      expect(def.header, `${def.name} (latest in ${def.file}) is missing SECURITY DEFINER`)
        .toMatch(/SECURITY\s+DEFINER/i)
      expect(def.header, `${def.name} (latest in ${def.file}) is missing SET search_path`)
        .toMatch(/SET\s+search_path/i)
    },
  )

  it('m019 is the latest definition of both rating aggregate functions', () => {
    expect(latest.get('update_song_rating_stats')?.file).toMatch(/^m019/)
    expect(latest.get('update_creator_review_stats')?.file).toMatch(/^m019/)
  })
})
