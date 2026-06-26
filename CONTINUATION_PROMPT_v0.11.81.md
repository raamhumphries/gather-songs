````
# CONTINUATION PROMPT — gather-songs v0.11.81

> **Continuation from**: v0.11.80 (error monitoring — Option A hybrid:
> Cloudflare Workers Observability for server-side + Sentry browser-only
> for client-side; 125 tests pass).
>
> **Project**: gather-songs.com — a Hebrew-first Israeli music platform.
> Next.js 15 (App Router) + Supabase + Cloudflare Workers via OpenNext.
> Hebrew UI at un-prefixed paths; English at `/en/...` via middleware-rewrite.
>
> **Operator preferences captured in v0.11.80 session**:
> - Operator prefers explicit step-by-step Hebrew instructions for manual ops
>   (said: "אני לא יודע לעשות דברים לבד אז אם אני צריך לעשות פעולות בעצמי
>   תן לי מדריך של צעד אחר צעד שיעזור לי לממש את ההצעה").
> - Operator wants conceptual explanations in plain Hebrew before being asked
>   to choose between technical options ("תסביר לי במילים פשוטות על מה
>   מדובר, מה אני בוחר?").
> - On six-provider error-monitoring comparison, operator picked the hybrid
>   path (Option A) — Cloudflare server + Sentry browser. Honoured the
>   project's privacy gates (no Session Replay, no PII beyond userId).

---

## §1 — Where v0.11.80 left things

The codebase at the start of v0.11.81 is in this state:

- **`package.json`** at version `0.11.80`. New dependency added v0.11.80:
  `@sentry/nextjs@^9.40.0` (installed 9.47.1). Otherwise unchanged from v0.11.79.

- **Browser-only Sentry init**: `instrumentation-client.ts` at project root.
  Guards on `NEXT_PUBLIC_SENTRY_DSN` + `production` environment. `Replay`
  integration explicitly NOT in `integrations: []`. Privacy hooks
  `buildBeforeSendHook` / `buildBeforeBreadcrumbHook` from
  `src/lib/monitoring/sanitize.ts` strip 13 sensitive key substrings at
  any recursion depth (capped at 8). 45 new tests pin the contract.

- **App Router error boundaries**: `src/app/error.tsx` (route-level,
  i18n-aware via `useTranslation`) + `src/app/global-error.tsx`
  (root-layout-level, self-contained `<html dir="rtl" lang="he">` with
  hardcoded Hebrew + an English fallback because I18nProvider is gone
  at that level). Both `useEffect` → `Sentry.captureException` tagged
  with `boundary` + `digest`.

- **Conditional `withSentryConfig`** in `next.config.ts`: activates only
  when all three of `SENTRY_AUTH_TOKEN` + `SENTRY_ORG` + `SENTRY_PROJECT`
  are set. Local dev without secrets uses the raw config.

- **Server-side observability**: unchanged. `wrangler.jsonc` still has
  `observability: { enabled: true }` (Cloudflare Workers Observability,
  the successor to Baselime). Has been on since pre-v0.11.79.

- **Six new env vars** documented in `.env.example`:
  `NEXT_PUBLIC_SENTRY_DSN` / `NEXT_PUBLIC_SENTRY_ENVIRONMENT` /
  `NEXT_PUBLIC_SENTRY_RELEASE` / `SENTRY_AUTH_TOKEN` (BUILD-ONLY secret) /
  `SENTRY_ORG` / `SENTRY_PROJECT`. Operator was given explicit step-by-step
  instructions in `INSTALL_GUIDE_v0.11.80.md` (Hebrew + English).

- **Tests**: 125 passed / 16 skipped / 0 failed. The 35 marker-styles
  tests + 10 player-button-state canaries from v0.11.78/v0.11.79 still
  pass; the 16 skipped are the two stub files waiting on a `gather-songs-test`
  Supabase project.

- **Bundle sizes at v0.11.80**: First Load JS shared 102 → 176 kB (+74 kB
  Sentry browser SDK, ~25-30 kB gzipped). `/map` 22.8 kB byte-identical.
  `/songs` 13.5 → 13.6 kB (+100 B). `/` 1.19 → 1.22 kB (+30 B). Middleware
  90.2 → 88.2 kB (−2 kB from `withSentryConfig` cleanup). Worker handler
  1.75 MiB gzipped (well under 3-MiB free + 10-MiB paid limits).

- **Documentation** all at v0.11.80: `README.md`, `CHANGELOG.md`,
  `.ai-context.md` (Quick Index 10 active rows 0.11.71 → 0.11.80; 0.11.70
  moved to archive), `INSTALL_GUIDE_v0.11.80.md`. Convention #21 added to
  `.ai-context.md` documenting the browser-only Sentry pattern.

- **Soft spots logged in v0.11.79 still pending**:
  `safeUrlForCss()` accepts scheme-relative URLs (`//host.example/...`)
  because the existing `startsWith('/')` check doesn't distinguish them
  from site-relative paths. Pinned by a test as "current behaviour —
  known soft spot". Not exploitable today.

---

## §2 — PRIMARY BRIEF: Profile dynamic OG images

This has been on the deferred list since v0.11.73. Per-song dynamic OG
images already exist at `src/app/songs/[id]/opengraph-image.tsx`. The same
machinery should now extend to profiles at `src/app/pro/[username]/`.

Goals:

1. New file `src/app/pro/[username]/opengraph-image.tsx`.
2. Brand-styled 1200×630 card with the profile's display name + username +
   primary expertise tags (top 3) + avatar.
3. Same privacy gate pattern as the song version (missing profile → brand
   default; private profile if any → brand default).
4. Same font handling — reuse `src/lib/og/fonts.ts` (Heebo 400 + 700).
5. Locale-insensitive (same image for `/pro/u` and `/en/pro/u`).
6. Build verification: WASM bundling on `opennextjs-cloudflare build`
   must produce the resvg+yoga WASM alongside the route.

This is much smaller than the v0.11.80 monitoring work. Estimate ~3-5 hours
of focused implementation + tests + docs.

---

## §3 — SECONDARY BRIEF candidates (operator picks)

If primary fits in one session and there's budget for more, surface these
2-3 options to the operator and let them pick. Don't autonomously pick.

1. **`safeUrlForCss()` hardening** to reject scheme-relative URLs.
   Tiny change: extend the validator to reject `startsWith('//')` before
   the `startsWith('/')` accept. One file (`src/c/map/markerStyles.ts`),
   one test update (the soft-spot pin in `src/test/marker-styles.test.ts`
   flips from documented-current-behaviour to documented-hardened).

2. **LRC karaoke** — time-synced lyrics inside ListeningMode. Requires
   a new `songs.lyrics_lrc` column (DB migration), an LRC parser
   (`src/lib/media/lrc.ts`), per-line render with active-line highlight
   tied to `currentTime`. Larger than (1), involves a DB migration.

3. **Site-wide search bar** — has been in the deferred list since SEO
   Foundation. Affects Navbar, requires a Supabase RPC or view for the
   cross-table search query, and would unblock JSON-LD `SearchAction` in
   the WebSite schema (currently omitted because we have no search).

4. **Un-skipping the 16 stub tests** — requires provisioning a
   `gather-songs-test` Supabase project (Open Issue logged in
   `.ai-context.md`). Wire `TEST_SUPABASE_URL` + `TEST_SUPABASE_SERVICE_KEY`
   in `.env.test`, apply migrations, un-skip in order
   (`profile-trigger` first, then `rls-isolation`).

5. **Profile review system phase 2** — the v0.11.68 work added the
   auth-redirect reason `review`; the actual review UI is a stub.

Operator's choice between these — don't autonomously pick.

---

## §4 — Constraints that apply to every change

### Hard constraints

1. **Hebrew RTL primary, English LTR secondary**. Every new user-visible
   string goes through the i18n CSV at `src/i18n/translations.csv` (UTF-8 BOM
   is load-bearing — don't strip it). New keys also need an entry in the
   English column.

2. **Behaviour-preserving changes** for the refactored components from
   v0.11.79 (CreatorMap, ListeningMode) — the 35 marker-styles tests +
   10 player-button-state canaries must still pass. Total must stay at
   ≥125 pass.

3. **No new files over 500 lines.** v0.11.80's largest new file was
   `INSTALL_GUIDE_v0.11.80.md`; in `src/` the largest new is `sanitize.ts`
   at ~170 lines. Keep that hygiene.

4. **No server-side Sentry**. `instrumentation.ts` (without `-client`) is
   FORBIDDEN as long as the upstream `@sentry/nextjs` + OpenNext + Workers
   issues remain open (#18842, #18843, #19213). Server-side observability
   stays on Cloudflare Workers Observability.

5. **No Session Replay** in Sentry. The integration is excluded from
   `integrations: []` and sample rates are zero. Defence in depth.

6. **Supabase write convention #18**: every `.update() / .insert() /
   .upsert() / .rpc()` call ends its payload with `as never`. Still applies.

7. **React hooks hygiene**: every `useRef<T>()` gets an explicit initial
   value (`useRef<T | null>(null)` if T doesn't include undefined). Every
   `useEffect` lists all referenced values in its dep array. No
   `console.log` in committed code.

8. **Storage policy invariants** still hold. `song-files` is private;
   signed URLs only; `avatars` + `song-covers` are public.

9. **Migration discipline** (Convention #19): if the new work requires
   a DB change (LRC karaoke would; per-profile OG would NOT), use a new
   `db/m020_*.sql` file — idempotent, atomic, with `BEGIN ... COMMIT`.
   Document the manual op in the INSTALL_GUIDE.

10. **Privacy redaction** is non-negotiable. If a new code path attaches
    new data to a Sentry event (via `extra` or `tags`), check that no
    sensitive keys are introduced. The `SENSITIVE_KEYS` list in
    `src/lib/monitoring/sanitize.ts` covers the common cases — extend it
    if a new domain term emerges (and add a test case in the same PR).

### Soft constraints (preferred patterns)

- Folder abbreviations stay (`src/c/sng/`, `src/c/map/`, etc.). No rename.
- `<LLink>` for client-component links; `localePath(href, locale)` for
  server components (Convention #20).
- Glassmorphic dark theme — Cyan / Electric Violet / Lime neon accents;
  deep matte black background.
- Mobile-first responsive; touch targets ≥ 44×44 CSS pixels.

---

## §5 — How to start

```bash
# 1. Read the skill manifests first
view /mnt/skills/public/product-self-knowledge/SKILL.md
view /mnt/skills/public/frontend-design/SKILL.md   # if you touch UI
view /mnt/skills/public/file-reading/SKILL.md       # if you read uploads

# 2. Extract the v0.11.80 archive
cd /home/claude
mkdir gather-songs && cd gather-songs
unzip /mnt/user-data/uploads/gather-songs-v0_11_80.zip

# 3. Install deps + verify baseline
npm install
npx tsc --noEmit       # should be 0 errors
npm test                # should be 125 pass / 16 skip / 0 fail

# 4. Confirm bundle baseline
NEXT_PUBLIC_SUPABASE_URL="https://placeholder.supabase.co" \
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiIsImlhdCI6MTcwMDAwMDAwMH0.placeholder" \
npx next build
# First Load JS shared should be 176 kB; /map 22.8 kB; /songs 13.6 kB; middleware 88.2 kB.
```

---

## §6 — Deliverables checklist (recursive — every release re-checks)

Before declaring v0.11.81 done:

- [ ] `package.json` version bumped to `0.11.81`.
- [ ] `CHANGELOG.md` has a new entry at top dated 2026-XX-XX with the
      v0.11.81 work; banner updated.
- [ ] `.ai-context.md` has a new Quick Index row at top; Current Version
      updated; if 11 active rows, oldest (0.11.71) moved to archive with
      the archive's range-header updated.
- [ ] `README.md` banner updated to 0.11.81 + the release notice block at
      the top of the file references v0.11.81.
- [ ] `INSTALL_GUIDE_v0.11.80.md` DELETED; `INSTALL_GUIDE_v0.11.81.md` NEW.
      Include Hebrew summary section + English section + upgrade steps +
      smoke-test + rollback notes.
- [ ] If any new file is over 500 lines, split it.
- [ ] `npx tsc --noEmit` clean.
- [ ] `npm test` shows ≥125 pass / 16 skip / 0 fail. NEW tests for new
      code paths required (Project rule §10).
- [ ] `npx next build` clean. Bundle delta documented in the CHANGELOG.
- [ ] `npx opennextjs-cloudflare build` clean.
- [ ] Audit greps:
  ```bash
  grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts"
  grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"
  grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"
  ```
  All three must show zero hits.
- [ ] `grep -rn "dangerouslySetInnerHTML=" src/` shows exactly one
      hit at `src/c/seo/JsonLd.tsx:86`.
- [ ] Live HTTP probe (Hebrew RTL + English LTR + `/map` + `/songs`).
- [ ] Hidden files included in archive: `.env.example`, `.env.local.example`,
      `.gitignore`, `.ai-context.md`, `.ai-context-archive-2026Q2.md`,
      `instrumentation-client.ts`.
- [ ] `node_modules/` and `.next/` and `.open-next/` and `.wrangler/` and
      `tsconfig.tsbuildinfo` are NOT in the archive.
- [ ] All files referenced in the new CHANGELOG entry actually exist in
      the archive.

---

## §7 — Important file pointers for v0.11.81 work

If the primary brief (profile OG) goes ahead, study these first:

- `src/app/songs/[id]/opengraph-image.tsx` — the existing per-song template
  to copy from.
- `src/lib/og/fonts.ts` — embedded Heebo 400 + 700; reuse via
  `getHeeboFontData(400)` and `getHeeboFontData(700)`.
- `src/app/pro/[username]/page.tsx` — see how the profile page already
  fetches `display_name`, `username`, `expertise_tags`, `avatar_url`,
  `is_public`-style flags.
- `.ai-context.md` Convention #18 — "Dynamic OG images via Next.js File
  Convention + embedded fonts" documents the patterns and pitfalls (Satori
  font fallback, the `useFileConventionImage` flag in `buildPageMetadata`,
  the privacy gate).
- Root-Cause Log §0.11.69-A — "openGraph.images REPLACED not merged" —
  same pitfall would apply to the profile case.

---

## §8 — The brief-handoff reminder

Read this last so it's the most recent thing in working memory:

- v0.11.80 wired error monitoring. Operator picked Option A. Don't
  re-litigate that choice unless the operator brings it up.
- v0.11.81's PRIMARY is profile OG (small, well-scoped, predictable).
  Sentry-side, the system is now production-grade — don't touch it
  without a real bug report.
- For the SECONDARY brief, present options and ask the operator. The
  established pattern is: surface 2-3 candidates, recommend one, wait
  for the operator's pick.

End of CONTINUATION_PROMPT_v0.11.81.md.
````
