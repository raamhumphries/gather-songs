# 🧰 Conventions Index — the 33 established patterns

> One-line summary + link per convention. When you spot a pattern in
> the code you don't recognise, check the number in a comment or
> commit message and look it up here.
>
> **File split**: for readability, conventions are grouped by topic
> across five topical files + one file for the new #22. The numbers
> below are stable — they never change, so a comment saying
> "per Convention #18" always points to the same rule regardless of
> where the convention file lives.

---

## By number (chronological)

| # | Convention | Where | Established |
|---|---|---|---|
| 1 | Supabase writes — always `as never` | [core.md#1-supabase-writes--always-as-never](./core.md) | — |
| 2 | `useRef` — always pass initial value | [core.md#2-useref--always-pass-initial-value](./core.md) | — |
| 3 | Side effects on prop changes — `useEffect`, not `useState` | [core.md](./core.md#3-side-effects-on-prop-changes--useeffect-not-usestate) | — |
| 4 | `Promise.all` for independent reads | [core.md](./core.md#4-promiseall-for-independent-reads) | — |
| 5 | No `console.log` in production code paths | [core.md](./core.md#5-no-consolelog-in-production-code-paths) | — |
| 6 | Hebrew UI, English code | [core.md](./core.md#6-hebrew-ui-english-code) | — |
| 7 | Supabase Realtime — add the table to the publication | [core.md](./core.md#7-supabase-realtime--add-the-table-to-the-publication) | — |
| 8 | Map clustering & per-category symbology | [core.md](./core.md#8-map-clustering--per-category-symbology) | — |
| 9 | Notifications surface | [core.md](./core.md#9-notifications-surface) | — |
| 10 | RTL/LTR — prefer logical properties over physical | [ui-a11y-rtl.md](./ui-a11y-rtl.md) | v0.11.57 |
| 11 | Deployment — Cloudflare Workers via OpenNext | [deployment-domain.md](./deployment-domain.md) | — |
| 12 | Domain-enum localization — reverse-lookup pattern | [deployment-domain.md](./deployment-domain.md) | v0.11.58 |
| 13 | Accessibility baseline (WCAG 2.2 AA) | [ui-a11y-rtl.md](./ui-a11y-rtl.md) | v0.11.52 |
| 14 | Per-route document titles via `generateMetadata` + `title.template` | [seo-metadata.md](./seo-metadata.md) | v0.11.59 |
| 15 | Per-route SEO metadata via `buildPageMetadata()` | [seo-metadata.md](./seo-metadata.md) | v0.11.69 |
| 16 | JSON-LD structured data on three pages | [seo-metadata.md](./seo-metadata.md) | v0.11.71 |
| 17 | hreflang via URL-prefix middleware rewrite | [seo-metadata.md](./seo-metadata.md) | v0.11.72 |
| 18 | Dynamic OG images via Next.js File Convention + embedded fonts | [seo-metadata.md](./seo-metadata.md) | v0.11.73 |
| 19 | Two-table UPDATE pattern via RPC | [deployment-domain.md](./deployment-domain.md) | v0.11.74 |
| 20 | Locale-aware in-app `<Link>` references | [deployment-domain.md](./deployment-domain.md) | v0.11.75 |
| 21 | Browser-only Sentry monitoring | [monitoring.md](./monitoring.md) | v0.11.80 |
| 22 | History is split, not shortened | [documentation.md](./documentation.md) | v0.11.82 |
| 23 | Per-release documentation maintenance discipline | [documentation.md](./documentation.md) | v0.11.83 |
| 24 | Status board + ownership tags (Claude-only work first, operator work deferred) | [documentation.md](./documentation.md) | v0.11.86 |
| 25 | Cross-user trigger functions are SECURITY DEFINER + pinned search_path | [deployment-domain.md](./deployment-domain.md) | v0.11.89 |
| 26 | Every new table gets explicit Data API grants (Supabase change 2026-10-30) | [deployment-domain.md](./deployment-domain.md) | v0.11.100 |
| 27 | The map works — add beside it in new files, never restructure or "optimise" it (operator's rule) | [core.md](./core.md#8-map-clustering--per-category-symbology) | v0.11.128 |
| 28 | Lint — `npm run lint` reports 0 errors; no components inside components; disables only with a reason | [core.md](./core.md#28-lint--npm-run-lint-reports-0-errors-v011139-qa-1) | v0.11.139 |
| 29 | A column members must not write needs a column-level GRANT; a CHECK on a live column is looser than the data + `NOT VALID` | [deployment-domain.md](./deployment-domain.md) | v0.11.143 |
| 30 | An operator task's status is a CLAIM — verify it against the data before planning around it | [documentation.md](./documentation.md) | v0.11.143 |
| 31 | A diagnostic query has to be able to fail for the right reason (reserved words, positive controls, schema, sort order) | [deployment-domain.md](./deployment-domain.md) | v0.11.143 |
| 32 | A stored file is exactly as private as the row it belongs to — a bucket's read policy repeats the row policy | [deployment-domain.md](./deployment-domain.md) | v0.11.147 |
| 33 | Squash-merge: one commit on `main` per release — on purpose (many small AI commits; one release = one deploy = one revert) | [documentation.md](./documentation.md) | v0.11.149 |
| 34 | `npm audit fix --force` may propose a DOWNGRADE — read the version before running it (npm walks backwards when the advisory is in the newest line) | [deployment-domain.md](./deployment-domain.md) | v0.11.151 |
| 35 | `CREATE OR REPLACE FUNCTION` replaces the WHOLE body — diff it before rewriting, and read the migrations rather than `schema.sql` for what runs today | [deployment-domain.md](./deployment-domain.md) | v0.11.155 |

---

## By topic (find what you need)

### 🧵 Foundational patterns — read before ANY non-trivial change
→ [core.md](./core.md) (Conventions #1–#9, #27, #28)

### 🎨 Visual + accessible surface — before touching layout, focus, or ARIA
→ [ui-a11y-rtl.md](./ui-a11y-rtl.md) (Conventions #10, #13)

### 🔍 Search + social sharing — before touching metadata, robots, sitemap, OG
→ [seo-metadata.md](./seo-metadata.md) (Conventions #14–#18)

### 🚀 Deployment + localisation + RPC + Link + grants — before touching CF setup, i18n, or who may write a column
→ [deployment-domain.md](./deployment-domain.md) (Conventions #11, #12, #19, #20, #25, #26, #29, #31, #32, #34, #35)

### 📡 Error monitoring — before touching Sentry init or capture helpers
→ [monitoring.md](./monitoring.md) (Convention #21)

### 📚 Documentation lifecycle — before deleting/trimming docs OR cutting a release
→ [documentation.md](./documentation.md) (Conventions #22, #23, #24, #30, #33)

---

## Adding a new convention

When a pattern becomes established enough to be a rule, add it as
Convention #27 (or the next number). Steps:

1. Pick the topical file it fits into (or create a new topical file
   if it's a new area — e.g. a "testing conventions" file).
2. Add a `## N. Title of the convention` header inside the file.
3. Write the WHY, the WHAT, and the check (grep pattern, test file,
   whatever proves the rule is respected).
4. Add a row to the by-number table above **AND** update the
   relevant "By topic" section.
5. Reference it by number in code comments or CHANGELOG entries so
   future readers can look it up.

Convention #22 was added in v0.11.82 (docs reorg). Convention #23
was added in v0.11.83 (per-release maintenance discipline) — see
their release entries in `docs/changelog/` for full context.
Convention #24 was added in v0.11.86 (status board + who-acts tags).
Convention #25 was added in v0.11.89 (SECURITY DEFINER on cross-user triggers, §0.11.89-A).
Convention #26 (Data API grants) was added in v0.11.100.
Convention #29 was added in v0.11.143 (column-level UPDATE grants + `NOT VALID` CHECKs on live columns, §0.11.143-A).
Conventions #30 and #31 were added in v0.11.143 after two operator statuses were found stale (§0.11.143-C) and a
run of diagnostic queries produced several confident wrong answers — verify a status before planning around it, and
write checks that can fail for the right reason.
