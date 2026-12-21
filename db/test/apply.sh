#!/usr/bin/env bash
# ============================================================
# GATHER SONGS — build a test database from the project's own SQL
# db/test/apply.sh  (v0.11.153 — D-6)
# ============================================================
#
# Applies, in order:
#   1. db/test/harness.sql  — the Supabase parts (auth, storage, roles)
#   2. db/schema.sql        — the project's schema, UNCHANGED
#   3. db/pol.sql           — the storage policies, UNCHANGED
#   4. db/mNNN_*.sql        — every migration in number order, UNCHANGED
#
# Nothing but the harness is test-only. If a migration has to be edited
# to apply here, that is a finding about the migration, not about this
# script — the point is to run the SQL the live database runs.
#
# ON_ERROR_STOP is deliberately OFF for the project's own files: one run
# reports every problem rather than the first. The script then fails if
# anything errored, so CI still goes red.
#
# Usage: DATABASE_URL=postgres://... db/test/apply.sh
set -uo pipefail

: "${DATABASE_URL:?DATABASE_URL is required}"
cd "$(dirname "$0")/../.."

log="$(mktemp)"
trap 'rm -f "$log"' EXIT

# A project file must EXIST and psql must exit 0 for it. ON_ERROR_STOP is
# off so one run reports every SQL error, but psql still fails on a
# missing file, a dead connection or a bad invocation — and that must not
# be swallowed, or a renamed schema.sql would make this script print
# "Applied cleanly" over an empty database.
failed=0
run() {
  local file="$1" stop="$2"
  if [ ! -f "$file" ]; then
    echo "MISSING: $file — expected by this script" | tee -a "$log"
    failed=1
    return
  fi
  echo "── $file"
  psql "$DATABASE_URL" -v ON_ERROR_STOP="$stop" -q -f "$file" 2>&1 | tee -a "$log"
  # ${PIPESTATUS[0]} is psql's status, not tee's.
  if [ "${PIPESTATUS[0]}" -ne 0 ]; then
    echo "psql exited non-zero for $file" | tee -a "$log"
    failed=1
  fi
}

# The harness must apply cleanly or nothing below means anything.
run db/test/harness.sql 1 || { echo "FATAL: the harness itself failed"; exit 1; }

# Both are required. The earlier `[ -f db/pol.sql ] && …` guard meant a
# renamed pol.sql was SILENTLY SKIPPED and the script still reported
# success — with all 16 storage policies missing from the database.
run db/schema.sql 0
run db/pol.sql 0

# m001 is skipped, and only m001.
#
# It is the project's first migration and it reshapes the ORIGINAL songs
# table. Its DROPs are IF EXISTS and cannot fail; what fails are
# `UPDATE songs SET youtube_url = external_url` (m001.sql:22) and
# `RENAME COLUMN cover_image_url` (m001.sql:33), because today's
# db/schema.sql has had neither column for years. The error is
# `column "external_url" does not exist`, and it is correct.
# It is history, not a step in building the current schema; the live
# database ran it years ago on the shape it was written for.
#
# If a future migration ever needs skipping too, say why here. The list
# must stay short enough to read, or this script stops proving that the
# project's own SQL applies.
for m in $(ls db/m*.sql | sort -V); do
  case "$(basename "$m")" in
    m001.sql) echo "── $m  (SKIPPED: legacy, see the note in this script)"; continue ;;
  esac
  run "$m" 0
done

echo
echo "════════════════════════════════════════════"
# Only real errors. psql prefixes NOTICEs with "psql:file:line:" too, and
# the NOTICEs here are the migrations being idempotent — "already exists,
# skipping" is them working, not failing (Convention: every migration is
# re-runnable). Matching on "ERROR:" alone keeps those out.
# FATAL and PANIC too: a server restart or a dropped connection mid-file
# is not an "ERROR:" line, and it would otherwise pass unnoticed.
if grep -qE '(ERROR|FATAL|PANIC):' "$log" || [ "$failed" -ne 0 ]; then
  echo "PROBLEMS while applying — every one of them:"
  grep -E '(ERROR|FATAL|PANIC):|^MISSING:|^psql exited' "$log" \
    | sed 's/^psql://' | sort | uniq -c | sort -rn
  echo "════════════════════════════════════════════"
  exit 1
fi

# ── What is actually in the database, ASSERTED, not just printed ──
#
# Printing the counts proves nothing: a database with no policies prints
# "policies: 0" and the step stays green, and then a release-2 test
# asserting "B cannot read A's file" passes because NOTHING is allowed.
# These three are the floor. They are deliberately `>=` so adding a table
# or a policy does not break the build — the point is to catch a
# collapse, not to pin a number.
read -r tables policies rls <<<"$(psql "$DATABASE_URL" -qAt -F' ' -c "
  SELECT
    (SELECT count(*) FROM pg_tables WHERE schemaname = 'public'),
    (SELECT count(*) FROM pg_policies WHERE schemaname IN ('public','storage')),
    (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity);")"

echo "tables: $tables · policies: $policies · RLS enabled on: $rls"

MIN_TABLES=26
MIN_POLICIES=98
bad=0
[ "${tables:-0}"   -ge "$MIN_TABLES"   ] || { echo "FAIL: $tables tables, expected >= $MIN_TABLES"; bad=1; }
[ "${policies:-0}" -ge "$MIN_POLICIES" ] || { echo "FAIL: $policies policies, expected >= $MIN_POLICIES"; bad=1; }
# Every table carries RLS. Convention #25: a new table gets policies.
[ "${rls:-0}" -eq "${tables:-0}" ] || { echo "FAIL: RLS on $rls of $tables tables"; bad=1; }
[ "$bad" -eq 0 ] || { echo "════════════════════════════════════════════"; exit 1; }

echo "Applied cleanly, and the database is not empty."
echo "════════════════════════════════════════════"
