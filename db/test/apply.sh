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

run() {
  local file="$1" stop="$2"
  echo "── $file"
  psql "$DATABASE_URL" -v ON_ERROR_STOP="$stop" -q -f "$file" 2>&1 | tee -a "$log"
}

# The harness must apply cleanly or nothing below means anything.
run db/test/harness.sql 1 || { echo "FATAL: the harness itself failed"; exit 1; }

run db/schema.sql 0
[ -f db/pol.sql ] && run db/pol.sql 0

# m001 is skipped, and only m001.
#
# It is the project's first migration and it reshapes the ORIGINAL songs
# table: it drops `external_url` and `upload_source`, which `db/schema.sql`
# has not had for a long time. Applied to a database built from today's
# schema.sql it fails on `column "external_url" does not exist` — correctly.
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
if grep -q 'ERROR:' "$log"; then
  echo "ERRORS while applying — every one of them:"
  grep 'ERROR:' "$log" | sed 's/^psql://' | sort | uniq -c | sort -rn
  echo "════════════════════════════════════════════"
  exit 1
fi

echo "Applied cleanly. What is in the database:"
psql "$DATABASE_URL" -qAt -c "
  SELECT 'tables:    ' || count(*) FROM pg_tables WHERE schemaname = 'public'
  UNION ALL SELECT 'policies:  ' || count(*) FROM pg_policies WHERE schemaname IN ('public','storage')
  UNION ALL SELECT 'functions: ' || count(*) FROM pg_proc p
     JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
  UNION ALL SELECT 'rls on:    ' || count(*) FROM pg_class c
     JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity;"
echo "════════════════════════════════════════════"
