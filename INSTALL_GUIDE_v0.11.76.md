# Gather Songs — Install / Upgrade Guide
## Version 0.11.76 — Documentation archive split (no code changes)

> **TL;DR for upgraders from v0.11.75:** Pull, redeploy. **NOTHING ELSE.**
> No database migration. No env vars. No storage policy changes. No new dependencies.
> The runtime is byte-identical to v0.11.75; the only files that changed
> are documentation (`CHANGELOG.md`, `.ai-context.md`, `README.md`,
> `INSTALL_GUIDE`, and two new archive files).

---

## What changed in v0.11.76

This is a **documentation-only release**. After 75 release cycles, the project's
two operational memory files had grown to sizes that were becoming inconvenient
for AI-assisted sessions:

- `CHANGELOG.md` — ~7,600 lines / 516 KB
- `.ai-context.md` — ~2,500 lines / 300 KB

Both files are loaded at the start of every AI session, and the older entries
(pre-0.11.60) were consuming a disproportionate amount of context budget for
content that's rarely consulted day-to-day.

v0.11.76 splits each file into an **active** half (current work) and an
**archive** half (older history). **No information is lost** — every entry
that existed in v0.11.75 still exists in v0.11.76, just possibly in a sibling
file. Banners at the top of each file explain the relocation.

### New files

| File | Contains |
|---|---|
| `CHANGELOG_archive_pre_0_11_60.md` | CHANGELOG entries 0.11.15 → 0.11.59 (45 entries) |
| `.ai-context-archive-2026Q2.md` | Quick Index rows 0.11.25 → 0.11.65 (40 rows) + the "Historical Hotfixes (Full Detail)" section |

### Modified files

| File | Change |
|---|---|
| `CHANGELOG.md` | Header banner added explaining the split. Active entries: 0.11.60 → 0.11.76 (17 total, including the new 0.11.76 entry). Older entries removed (moved to archive). |
| `.ai-context.md` | Header note added. `Last Updated` and `Current Version` bumped. Quick Index trimmed to the most recent 11 rows (0.11.66 → 0.11.76). "Historical Hotfixes (Full Detail)" section removed (moved to archive). **All other sections are unchanged**, including the full Root-Cause Log, Permission Model, Project Conventions, Component Naming Map, Open Issues, etc. |
| `README.md` | Version bumped to 0.11.76; new release banner added at top. |
| `package.json` | Version bumped to 0.11.76. |

### Deleted files

| File | Replacement |
|---|---|
| `INSTALL_GUIDE_v0.11.75.md` | This file (`INSTALL_GUIDE_v0.11.76.md`). |

---

## Integrity verification

If you want to verify the split was lossless before deploying:

### CHANGELOG entry count

```bash
echo "Active CHANGELOG entries:"
grep -c "^## \[" CHANGELOG.md
# → expect 17 (0.11.60..0.11.76, including the new 0.11.76 entry)

echo "Archive CHANGELOG entries:"
grep -c "^## \[" CHANGELOG_archive_pre_0_11_60.md
# → expect 45 (0.11.15..0.11.59)

echo "Combined (pre-existing):"
echo "$(grep -c '^## \[' CHANGELOG.md) + $(grep -c '^## \[' CHANGELOG_archive_pre_0_11_60.md) - 1 = $(( $(grep -c '^## \[' CHANGELOG.md) + $(grep -c '^## \[' CHANGELOG_archive_pre_0_11_60.md) - 1 ))"
# → expect 61 (the -1 subtracts the new 0.11.76 entry that didn't exist in v0.11.75)
```

If those numbers are wrong, **do not deploy** — the split was lossy. The
v0.11.75 archive's `CHANGELOG.md` had 61 entries; the active+archive pair
should account for all of them.

### `.ai-context.md` Quick Index count

```bash
echo "Active .ai-context.md Quick Index rows:"
grep -cE "^\| (\*\*0\.11\.|0\.11\.)" .ai-context.md
# → expect 11 (the new 0.11.76 row + 0.11.66..0.11.75)

echo "Archive .ai-context-archive-2026Q2.md Quick Index rows:"
grep -cE "^\| (\*\*0\.11\.|0\.11\.)" .ai-context-archive-2026Q2.md
# → expect 41 (0.11.65..0.11.25)
```

### No code references broken

```bash
node_modules/.bin/tsc --noEmit
# → expect 0 errors (byte-identical to v0.11.75 since no .ts/.tsx files changed)
```

---

## Upgrade checklist

### 1. Pull the new version

```bash
git pull
# or extract the archive to your project directory
```

### 2. (Optional) Refresh the lockfile timestamp

```bash
npm install
```

This is **only** needed if your `node_modules` or `package-lock.json`
timestamp is out of sync with the new `package.json`. No new dependencies
were added; you can skip this step if you're deploying from a clean lockfile
via `npm ci`.

### 3. Rebuild and deploy as usual

```bash
# For Vercel / generic Next.js deployment:
npm run build

# For Cloudflare Workers via OpenNext:
npm run build:cloudflare

# Or use whatever your CI/CD pipeline does (no changes to scripts in this release).
```

The application runtime is byte-identical to v0.11.75 — the build artifacts
will be the same.

---

## What was NOT touched

- Database schema: **no changes**. The latest migration is still
  `db/m018_profiles_rls_hardening.sql` from v0.11.74. If you've already
  run it, you're current.
- Environment variables: **no changes**. The same `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY`, etc. as in v0.11.75.
- Storage buckets: **no changes**. The four buckets (`avatars`, `song-covers`,
  `song-files`, `suggestion-files`) and their RLS policies are unchanged.
- Dependencies: **no changes**. `package.json` only bumped its `version` field.
- Translations CSV: **no changes**. `src/i18n/translations.csv` is unchanged;
  `src/i18n/translations.generated.ts` is unchanged.
- Source code: **no changes**. `src/**/*.{ts,tsx,js,jsx,css}` is byte-identical
  to v0.11.75.

---

## Downgrade path

If you need to roll back for any reason, just pull v0.11.75. The runtime
behaviour is identical; you'd just be reverting the documentation organization
back to the bigger single-file form. No data migration is needed in either
direction.

---

## What's next

v0.11.77 will introduce **error monitoring + a minimal test scaffold**. The
research phase (Sentry / Highlight / Axiom / Baselime / Hyperdx evaluation
for Cloudflare Workers compatibility) has not started yet — that work is
explicitly gated on a per-release brief and a maintainer decision on which
provider to onboard.

v0.11.78 will refactor `CreatorMap.tsx` (~1650 lines) and `ListeningMode.tsx`
(~1300 lines) into smaller modules via hook extraction and sub-component
splitting.

v0.11.79+ will add dynamic OG images for profile pages (reusing the v0.11.73
song-OG machinery) and address the long-term roadmap of features that
currently sit in the "do not touch without explicit brief" list.

---

## Need help?

- `README.md` — full setup guide from scratch (Supabase, env vars, Cloudflare).
- `CHANGELOG.md` — recent release history (0.11.60 → 0.11.76 in detail).
- `CHANGELOG_archive_pre_0_11_60.md` — older release history (0.11.15 → 0.11.59).
- `.ai-context.md` — project memory (Root-Cause Log, Permission Model,
  Conventions, Component Map, Open Issues).
- `.ai-context-archive-2026Q2.md` — older project memory (pre-0.11.66 Quick
  Index + Historical Hotfixes case studies).
- `DEBUG_GUIDE.md` — troubleshooting recipes.
- `db/m018_profiles_rls_hardening.sql` — the most recent migration (from
  v0.11.74).
