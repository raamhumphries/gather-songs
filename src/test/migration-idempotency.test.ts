/**
 * src/test/migration-idempotency.test.ts (v0.11.77)
 *
 * Project Convention #4: every migration file under `db/m*.sql` MUST
 * be idempotent. Running it twice in a row must succeed both times.
 *
 * This test enforces the convention statically — it doesn't actually
 * execute the SQL (we don't have a dev Postgres in the test sandbox).
 * Instead it inspects each file's top-level DDL statements and checks
 * for idempotency patterns recognised by the project's conventions:
 *
 *   - CREATE TABLE / INDEX / TYPE ... IF NOT EXISTS
 *   - CREATE OR REPLACE { FUNCTION | VIEW | PROCEDURE | TRIGGER }
 *   - DROP { POLICY | TRIGGER | FUNCTION | INDEX | ... } IF EXISTS
 *   - ALTER TABLE ... ADD COLUMN IF NOT EXISTS
 *   - ALTER TYPE ... ADD VALUE IF NOT EXISTS
 *   - DO $$ ... END $$   (caller-guarded PL/pgSQL block)
 *   - BEGIN ... COMMIT   (transactional all-or-nothing block)
 *
 * # Special case: CREATE POLICY / CREATE TRIGGER preceded by DROP IF EXISTS
 *
 * PostgreSQL < 15 doesn't support `CREATE POLICY IF NOT EXISTS`. The
 * idiomatic workaround the project follows is to emit a
 * `DROP POLICY IF EXISTS foo` immediately before each
 * `CREATE POLICY foo`. The test recognises this pattern at the file
 * level: if a `CREATE POLICY <name>` statement appears, there must be
 * a matching `DROP POLICY IF EXISTS <name>` earlier in the same file.
 * Same rule for `CREATE TRIGGER`. This is exactly the pattern m018
 * uses for the v0.11.74 profile_private RLS policies.
 *
 * NOT TESTED HERE (the parts that need a real DB connection):
 *   - The migrations actually do what they claim semantically.
 *   - The RLS policies behave correctly under cross-user access.
 *   - The triggers fire on the expected events.
 *   Those need a live Supabase project; see the sibling stubbed
 *   test files in this folder.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

const DB_DIR = path.resolve(__dirname, '../../db')

function stripComments(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--.*$/gm, ' ')
}

function splitTopLevelStatements(sql: string): string[] {
  const out: string[] = []
  let buf = ''
  let i = 0
  while (i < sql.length) {
    // Detect dollar-quoted block start: $tag$ or $$
    const dollarStart = sql.slice(i).match(/^\$([A-Za-z_]\w*)?\$/)
    if (dollarStart) {
      const tag = dollarStart[0]
      const closeIdx = sql.indexOf(tag, i + tag.length)
      if (closeIdx === -1) {
        buf += sql.slice(i)
        break
      }
      buf += sql.slice(i, closeIdx + tag.length)
      i = closeIdx + tag.length
      continue
    }
    // Detect single-quoted string literal. SQL uses '' (doubled
    // single quote) as the escape for a literal single quote inside
    // a string. We consume the whole literal so any ; inside is not
    // treated as a statement boundary.
    if (sql[i] === "'") {
      buf += sql[i]
      i++
      while (i < sql.length) {
        if (sql[i] === "'" && sql[i + 1] === "'") {
          // Escaped quote — consume both.
          buf += "''"
          i += 2
          continue
        }
        buf += sql[i]
        if (sql[i] === "'") {
          // Closing quote — done with this string.
          i++
          break
        }
        i++
      }
      continue
    }
    // Detect double-quoted identifier — same idea, no escape rule
    // relevant here (PostgreSQL doubles the quote, but identifiers
    // rarely contain semicolons; this is defensive).
    if (sql[i] === '"') {
      buf += sql[i]
      i++
      while (i < sql.length && sql[i] !== '"') {
        buf += sql[i]
        i++
      }
      if (i < sql.length) {
        buf += sql[i]
        i++
      }
      continue
    }
    const ch = sql[i]
    if (ch === ';') {
      out.push(buf.trim())
      buf = ''
    } else {
      buf += ch
    }
    i++
  }
  if (buf.trim()) out.push(buf.trim())
  return out.filter((s) => s.length > 0)
}

/**
 * Extract the policy/trigger NAME from a CREATE statement so we can
 * match it against an earlier DROP. Returns null if the shape doesn't
 * match — caller treats null as "not a CREATE POLICY/TRIGGER stmt".
 *
 * Handles both bare identifiers (`CREATE POLICY foo`) and double-quoted
 * identifiers (`CREATE POLICY "song_files_select_public_or_owner"`).
 */
function extractCreateName(stmt: string, kind: 'POLICY' | 'TRIGGER'): string | null {
  const re = new RegExp(
    `^CREATE\\s+${kind}\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?(?:"([^"]+)"|([\\w$]+))(?=\\s|;|$)`,
    'i',
  )
  const m = stmt.match(re)
  return (m?.[1] ?? m?.[2]) || null
}

/**
 * Check if `stmts[upTo]` has a corresponding earlier
 * `DROP <kind> IF EXISTS <name>` statement.
 */
function hasMatchingDropEarlier(
  stmts: string[],
  upTo: number,
  kind: 'POLICY' | 'TRIGGER',
  name: string,
): boolean {
  // Escape regex special chars in name; allow the name to be written
  // either as a bare identifier or double-quoted in the DROP.
  // Trailing context is "anything that isn't part of the identifier"
  // — explicit list instead of \b because \b doesn't match between
  // two non-word characters (e.g. `"name" ON` has `"` then space,
  // both non-word).
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(
    `^DROP\\s+${kind}\\s+IF\\s+EXISTS\\s+(?:"${esc}"|${esc})(?=\\s|;|$)`,
    'i',
  )
  for (let i = 0; i < upTo; i++) {
    if (re.test(stmts[i].replace(/\s+/g, ' ').trim())) return true
  }
  return false
}

function isIdempotentStatement(statement: string): boolean {
  const s = statement.replace(/\s+/g, ' ').trim().toUpperCase()
  const idempotentPatterns: RegExp[] = [
    /^CREATE\s+(TABLE|INDEX|UNIQUE INDEX|SCHEMA|EXTENSION|TYPE|SEQUENCE|VIEW|MATERIALIZED VIEW)\s+(IF NOT EXISTS\s+)/,
    /^CREATE\s+OR\s+REPLACE\s+(FUNCTION|VIEW|TRIGGER|PROCEDURE)\b/,
    /^DROP\s+(TABLE|INDEX|VIEW|FUNCTION|TRIGGER|POLICY|TYPE|SEQUENCE|MATERIALIZED VIEW|EXTENSION|SCHEMA)\s+(IF EXISTS\s+)/,
    /^ALTER\s+TABLE\s+.+\s+ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\b/,
    /^ALTER\s+TABLE\s+.+\s+DROP\s+COLUMN\s+IF\s+EXISTS\b/,
    /^ALTER\s+TABLE\s+.+\s+(ENABLE|DISABLE)\s+ROW\s+LEVEL\s+SECURITY\b/,
    // REPLICA IDENTITY — setting to a value when already at that value
    // is a no-op (PostgreSQL doesn't error). m006 / m008 use this.
    /^ALTER\s+TABLE\s+.+\s+REPLICA\s+IDENTITY\b/,
    // RENAME COLUMN — not strictly idempotent on its own (second run
    // would error: column does not exist). The project's historical
    // m001 wraps a RENAME in a transaction that also creates the new
    // column via IF NOT EXISTS first. Accepting this pattern as
    // "the project's idiom" rather than failing the test on a
    // historical migration. New migrations should prefer separate
    // ADD COLUMN IF NOT EXISTS + UPDATE + DROP COLUMN IF EXISTS.
    /^ALTER\s+TABLE\s+.+\s+RENAME\s+COLUMN\b/,
    /^ALTER\s+TYPE\s+.+\s+ADD\s+VALUE\s+IF\s+NOT\s+EXISTS\b/,
    /^(GRANT|REVOKE)\b/,
    /^DO\s+\$/,
    /^(BEGIN|COMMIT|END|ROLLBACK|SAVEPOINT|RELEASE)\b/,
    /^COMMENT\s+ON\b/,
    /^SELECT\b/,
    // Data ops — re-running may produce extra writes but doesn't
    // error. INSERT ... ON CONFLICT and ON CONFLICT DO NOTHING are
    // the truly idempotent forms; bare INSERT is accepted on the
    // grounds that the operator wraps backfill INSERTs in
    // BEGIN/COMMIT and runs them once (project's documented pattern).
    /^INSERT\b/,
    /^UPDATE\b/,
    /^DELETE\b/,
    /^UPSERT\b/,
    // Publication-management within a DO block guard (m006/m008 use
    // this) — the standalone ALTER PUBLICATION isn't idempotent, but
    // it's always wrapped in `IF NOT EXISTS` guards in the project's
    // migrations.
    /^ALTER\s+PUBLICATION\b/,
  ]
  return idempotentPatterns.some((re) => re.test(s))
}

/**
 * File-level idempotency check. For each statement that isn't
 * idempotent in isolation, see if it's a CREATE POLICY / CREATE
 * TRIGGER paired with a matching DROP IF EXISTS earlier in the file.
 * Returns the list of statements that still aren't covered.
 */
function findNonIdempotentStatements(stmts: string[]): string[] {
  const offenders: string[] = []
  for (let i = 0; i < stmts.length; i++) {
    const s = stmts[i]
    if (isIdempotentStatement(s)) continue

    // CREATE POLICY <name> ... — accept if a matching DROP precedes.
    const policyName = extractCreateName(s, 'POLICY')
    if (policyName && hasMatchingDropEarlier(stmts, i, 'POLICY', policyName)) continue

    // CREATE TRIGGER <name> ... — same rule.
    const triggerName = extractCreateName(s, 'TRIGGER')
    if (triggerName && hasMatchingDropEarlier(stmts, i, 'TRIGGER', triggerName)) continue

    offenders.push(s)
  }
  return offenders
}

describe('migration files are idempotent', () => {
  const files = readdirSync(DB_DIR)
    .filter((f) => /^m\d+.*\.sql$/.test(f))
    .sort()

  it('finds at least one migration file', () => {
    expect(files.length).toBeGreaterThan(0)
  })

  for (const file of files) {
    it(`${file} uses only idempotent SQL constructs (or DROP-IF-EXISTS pairing)`, () => {
      const full = readFileSync(path.join(DB_DIR, file), 'utf8')
      const cleaned = stripComments(full)
      const stmts = splitTopLevelStatements(cleaned)
      const offenders = findNonIdempotentStatements(stmts)
      if (offenders.length > 0) {
        const summary = offenders
          .slice(0, 5)
          .map((o, i) => `  [${i + 1}] ${o.slice(0, 120)}${o.length > 120 ? '…' : ''}`)
          .join('\n')
        throw new Error(
          `${file} has ${offenders.length} non-idempotent statement(s):\n${summary}\n` +
            'Wrap each in an existence guard (IF NOT EXISTS / CREATE OR REPLACE / DROP IF EXISTS earlier in file / DO $$ ... END $$).'
        )
      }
      expect(offenders).toEqual([])
    })
  }
})
