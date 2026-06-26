# Continuation Prompt — gather-songs v0.11.79

````markdown
You are continuing development on **gather-songs** (https://gather-songs.com) — a Hebrew-first Israeli music platform built with Next.js 15 (App Router) + Supabase + Cloudflare Workers via OpenNext. Hebrew UI is the default at un-prefixed paths (`/`, `/about`); English lives at `/en/...` via middleware-rewrite (v0.11.72).

The current release is **v0.11.78** (shipped 2026-06-06). The next release is **v0.11.79**. This prompt sets the brief, the constraints, and the recursive checklist for v0.11.79.

---

## 1. The codebase you'll be working in

**Source**: extract `gather-songs-v0_11_78.zip` to `/home/claude/gather-songs`. Then immediately read these files in order — they're the project's load-bearing context and reading them BEFORE doing anything is mandatory:

1. `.ai-context.md` (~190 KB) — Quick Index (top of file; the 10 most-recent versions, currently 0.11.78 → 0.11.69), Root-Cause Log (read at least §0.11.78-A on the play-button stuck-spinner bug fix; §0.11.77-A on the EN-button hotfix; §0.11.74-A on RLS USING-true; §0.11.72-A on middleware-rewrite vs segment refactor), Permission Model, Storage Bucket Matrix, Project Conventions #1-20, Component Naming & Locations, Open Issues.
2. `CHANGELOG.md` (~225 KB) — entries 0.11.60 → 0.11.78. Read at LEAST the top three entries (0.11.78, 0.11.77, 0.11.76) to understand the recent shape of the codebase.
3. `INSTALL_GUIDE_v0.11.78.md` — the most recent release notes / deploy instructions.
4. `README.md` — version banner is at the top; the rest is the standing setup guide.

Older content lives in archive files (`.ai-context-archive-2026Q2.md`, `CHANGELOG_archive_pre_0_11_60.md`); load on demand, not by default. Quick Index entries 0.11.68 → 0.11.66 moved to the archive during v0.11.78's housekeeping; if you need their detail, that's where to look.

---

## 2. What v0.11.78 just shipped (you're building ON TOP of this)

A focused user-reported bug fix in Listening Mode on `/songs`. The user reported that clicking the PLAY button turned it into a spinner instead of becoming Pause, with the song still audible — no way to pause without exiting the player. Three coordinated changes plus a regression test:

**(A) NEW pure helper `src/lib/media/playerButtonState.ts`** with `derivePlayButtonState({isPlaying, resolving, isLoading, hasPlayableNow})`. Encodes the contract "if `isPlaying`, ALWAYS show Pause and keep the click enabled regardless of loading flags". `ListeningMode.tsx`'s play button now consumes this helper.

**(B) Resolving-flag leak fixed in `ListeningMode.tsx`'s URL-signing effect.** Pre-fix, `setResolving(false)` was only called inside the success/error branches of the async signing IIFE. The early-return branches (no current song, no resolvable source, non-native source, missing audioFilePath, AND the cancelled-after-await case) didn't reset the flag. A rapid native → non-native track switch could leave it stuck true forever. Every exit path now resets the flag.

**(C) Defensive `setIsLoading(false)` in `useMediaController.ts`'s YouTube `onError` + Spotify `'error'` handlers.** A driver error firing before the player became ready could leave `isLoading` stuck true.

**(D) NEW `src/test/player-button-state.test.ts`** with 10 unit tests; 4 are explicit regression cases for the user-reported bug (playing-while-resolving-stuck-true, playing-while-isLoading-stuck-true, etc.).

Full root-cause analysis in `.ai-context.md` §0.11.78-A. Test suite: 45 pass / 16 skip / 0 fail. **No DB migration, no env vars, no storage policy changes, no new deps.** Pull, `npm install`, `npm run build`.

---

## 3. The v0.11.79 brief — TWO items, both deferred from earlier releases

v0.11.78 was supposed to be the error-monitoring research release (deferred from v0.11.77's original brief). The operator prioritised the play-button bug fix over the monitoring work in v0.11.78. As a result, v0.11.79 has TWO items that have been queued, both of which deserve a release of their own. **Ask the operator which to tackle first**. Below is the full description of each so the operator can make an informed choice.

### Item 1 — Error-monitoring research + integration (deferred from v0.11.77 → v0.11.78 → v0.11.79)

This work has two phases:

**Phase 1 — Research (web_search + analysis, no code)**

Run web searches against TODAY's documentation for each of these six error-monitoring providers, focusing on Next.js 15 + Cloudflare Workers (OpenNext) compatibility:

  1. **Sentry** (sentry.io) — the incumbent; check if their Next.js 15 SDK works on Cloudflare Workers/edge runtime.
  2. **Highlight** (highlight.io) — session-replay + errors; OSS option.
  3. **Axiom** (axiom.co) — log-first but covers errors; native Cloudflare integration.
  4. **Better Stack** (betterstack.com, formerly Logtail) — log/error/uptime triad.
  5. **Baselime** (baselime.io) — Cloudflare-Workers-first; acquired by Cloudflare in 2024.
  6. **Hyperdx** (hyperdx.io) — OpenTelemetry-first.

For each, build a comparison along these axes:

  - **Cloudflare Workers compatibility** — does the SDK work in the Workers runtime today? Any gotchas with OpenNext specifically?
  - **Free tier** — concrete limits (events/month, retention, seats).
  - **Setup cost** — minutes to first event captured, lines of code, env vars needed.
  - **PII story** — what gets captured by default, how to scrub, does it auto-redact obvious patterns (emails, phones, tokens).
  - **Hebrew/RTL handling** — error messages may contain Hebrew strings; does the UI render them correctly without mojibake.
  - **Source maps on Workers** — does the SDK auto-upload source maps from OpenNext's build output?
  - **Realtime alerting** — Slack/email integration cost.
  - **Pricing on next tier up** — at what event volume does the free tier run out, and what's the next price point.

Search for each provider in the current calendar year — DO NOT answer from training data; documentation for these tools moves fast.

**Phase 2 — Present comparison + WAIT for choice**

After your research, present a comparison table to the operator. The table should make the trade-offs visible. Then **STOP and ask**:

> "Based on the research above, which provider would you like to integrate? Reply with the provider name (e.g. 'Sentry') or 'none / defer' if you'd like more time."

**DO NOT pick a provider and start integrating.** The PROMPT in this project explicitly forbids that. The operator's choice is the gate.

**Phase 3 — Integration (after operator's choice)**

Once the operator names a provider, integrate it with these constraints:

  - **Capture errors, NOT every console.log.** The project's audit grep checks `console.log` count is zero; the monitoring layer shouldn't reintroduce them. Use the provider's structured-error API.
  - **PII scrub** — at minimum, scrub the locale cookie value, any auth tokens, and any email addresses from error context.
  - **Layer placement** — global error boundary at `src/app/error.tsx` (check if it exists; add if not) + Server Action error handling + middleware error handling.
  - **Env vars** — provider-specific keys go in `.env.local` template + Cloudflare Workers secrets. Document in INSTALL_GUIDE_v0.11.79.md.
  - **Verify on Workers** — `opennextjs-cloudflare build` must succeed; bundle size delta documented in CHANGELOG.

### Item 2 — File-splitting refactor (deferred from v0.11.78 → v0.11.79)

`CreatorMap.tsx` (1656 lines) and `ListeningMode.tsx` (1320 lines after v0.11.78's ~25-line net addition) are both above the 1000-line tech-debt threshold flagged by the project rules. Both have been stable enough for several releases that a coordinated refactor is now reasonable.

**Suggested splits** (not prescriptive — the brief is "extract at least one hook or sub-component per file"):

  - **`CreatorMap.tsx`** → `useLeafletMap` hook (Leaflet init + cleanup) + `useCreatorMarkers` hook (marker rendering + popup wiring) + `useDistanceFilter` hook (radius slider state) + `<CreatorMapLegend>` sub-component + `<CreatorList>` sub-component.
  - **`ListeningMode.tsx`** → `useQueueBuilder` hook (source pool fetch + queue shuffle) + `<ListeningModePanel>` (the expanded source/filter UI) + keep the imperative player chrome in the top-level component.

**Constraints**:

  - **Each new file must be < 500 lines** to be worth extracting.
  - **Behaviour must be 100% identical** — no semantic changes in the split. Run the v0.11.78 player-button-state test suite + any other tests; all must pass.
  - **Verify the Hebrew UI + RTL** still works for both pages — file split is structural, not semantic, but a mis-split could re-introduce a wiring bug.
  - **Updates to component-naming map** in `.ai-context.md` — list the new files under their corresponding section.

### Choice gate

After reading this prompt, before writing any code or doing any web search, **ask the operator**:

> "v0.11.79 has two queued items: (1) error-monitoring research + integration (deferred since v0.11.77; needs research-and-choose-gate), or (2) file-splitting refactor for CreatorMap + ListeningMode (deferred from v0.11.78). Which one should I tackle this release? Reply with '1' or '2', or 'both' if you want them combined in v0.11.79 (which will be a longer session)."

**DO NOT pick autonomously.** Wait for the operator's reply.

---

## 4. Hard constraints (read every constraint — these are not optional)

  1. **Read the current SKILL.md files** at `/mnt/skills/public/*/SKILL.md` BEFORE writing any code or creating any file. The skill mapping is: docx for Word docs, pdf for PDFs, pptx for slides, xlsx for spreadsheets, frontend-design for any UI work.
  2. **Idempotent migrations only.** No migration is expected in v0.11.79 (monitoring is code-only, file-split is code-only), but if you do add one — every `db/m*.sql` MUST pass the v0.11.77 idempotency test (`npm test`). Patterns: CREATE IF NOT EXISTS, CREATE OR REPLACE, DROP IF EXISTS, ALTER ADD/DROP COLUMN IF NOT EXISTS / IF EXISTS, DO $$ ... END $$ blocks with explicit EXISTS guards.
  3. **No console.log in source.** Audit grep must remain zero. (If integrating error monitoring, use the provider's API, not console.log.)
  4. **No useRef<T>()** — always `useRef<T>(null)`. Convention #1.
  5. **No useState(() =>)** — eager initialisation only. Convention #2.
  6. **Operational `dangerouslySetInnerHTML` count is exactly 1**, at `src/c/seo/JsonLd.tsx:86` (the Next.js documented JSON-LD pattern with `<` → `\u003c` escape). Convention #16. If you add another, you've broken the convention — re-architect with React nodes instead.
  7. **No empty translation values.** Every key in `src/i18n/strings.csv` must have a non-empty value in BOTH `he` and `en` columns (UTF-8 BOM preserved on the CSV). After CSV edits, regenerate via `node scripts/build-translations.mjs`. The `predev` and `prebuild` scripts do this automatically.
  8. **`localePath` for all in-app links.** Use `<LLink>` from `@/c/ui/LLink` in client components; call `localePath(href, locale)` manually in server components. Convention #20.
  9. **Auth redirects use `buildAuthRedirectUrl(reason, path, locale)`** from `src/lib/constants.ts`.
  10. **Tests are required for new code paths.** Every new server action, helper, or non-trivial component gets at least one Vitest test added under `src/test/`. If the test needs a live DB, document it as a stub with `it.skip` and add a note to Open Issues. (The v0.11.78 `player-button-state.test.ts` is the model — pure helper, exhaustive coverage, zero setup.)
  11. **The test suite must pass at the end.** `npm test` shows 45+ passing / N skipped / 0 failing.
  12. **Supabase writes — always `as never`.** Convention #1 (in the conventions list, not the rules list). Every `.update() / .insert() / .upsert()` ends with `as never` until the upstream supabase-js type-narrowing is fixed.
  13. **Play-button regression** — if your refactor touches `ListeningMode.tsx` (likely in option 2), DO NOT regress the v0.11.78 fix. The button must use `derivePlayButtonState()` (or an equivalent isPlaying-first contract). The tests in `src/test/player-button-state.test.ts` are the canary; they must still pass.

---

## 5. Build verification (run these before declaring done)

```bash
cd /home/claude/gather-songs

# 1. TypeScript clean
npx tsc --noEmit

# 2. Build clean
NEXT_PUBLIC_SUPABASE_URL="https://placeholder.supabase.co" \
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiIsImlhdCI6MTcwMDAwMDAwMH0.placeholder" \
npx next build

# 3. Cloudflare Workers bundle clean
NEXT_PUBLIC_SUPABASE_URL="https://placeholder.supabase.co" \
NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiIsImlhdCI6MTcwMDAwMDAwMH0.placeholder" \
npx opennextjs-cloudflare build

# 4. Test suite passes
npm test

# 5. Audit greps — ALL must be empty
grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "useRef<[^>]*>(null)"   # must be empty
grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"   # must be empty
grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"   # must be empty

# 6. dangerouslySetInnerHTML count
grep -rn "dangerouslySetInnerHTML=" src/ --include="*.tsx" --include="*.ts"
# Must show exactly 1 operational hit: src/c/seo/JsonLd.tsx:86

# 7. Hebrew + RTL still working
NEXT_PUBLIC_SUPABASE_URL=... NEXT_PUBLIC_SUPABASE_ANON_KEY=... npx next start -p 3007 &
sleep 6
curl -s http://127.0.0.1:3007/about | grep -oE '<html[^>]+>' | head -1
# expected: <html lang="he" dir="rtl">
curl -s http://127.0.0.1:3007/en/about | grep -oE '<html[^>]+>' | head -1
# expected: <html lang="en" dir="ltr">
pkill -f "next start"
```

---

## 6. Deliverables (the SAME shape as v0.11.78)

1. **Modified / new source files** for the chosen item.
2. **`CHANGELOG.md`** — new v0.11.79 entry at the top (after the `---`), ≤700 words. Cover: what shipped (option 1, 2, or both), files modified, env vars added (option 1), manual op (provider account setup for option 1; nothing for option 2), build verification deltas, deferred items rolling forward.
3. **`.ai-context.md`** — header `> Current Version: 0.11.79`, header `> Last Updated: <today>`, new Quick Index row at the top. If the table reaches more than 10 rows, move the oldest (0.11.69) to `.ai-context-archive-2026Q2.md`. New Root-Cause Log entry if you discover anything load-bearing.
4. **`README.md`** — version banner updated.
5. **DELETE `INSTALL_GUIDE_v0.11.78.md`**; CREATE `INSTALL_GUIDE_v0.11.79.md` from scratch covering the manual op (provider account + env vars for option 1; nothing for option 2 unless tests require infrastructure changes).
6. **Archive**: `cd /home/claude/gather-songs && zip -rq /mnt/user-data/outputs/gather-songs-v0_11_79.zip . -x "node_modules/*" ".next/*" ".cache/*" ".npm/*" ".npm-global/*" ".local/*" ".config/*" "tsconfig.tsbuildinfo" ".npmrc" ".wget-hsts" "*.zip" ".wrangler/*" ".open-next/*"`
7. **Call `present_files`** with the zip path.
8. **Write `CONTINUATION_PROMPT_v0.11.80.md`** for the next session. v0.11.80's likely brief: whichever of (option 1, option 2) was NOT picked for v0.11.79, plus profile dynamic OG images (long-pending).

---

## 7. If you hit a wall

  - **Provider rejected at integration time** (option 1; e.g. their Next.js SDK doesn't work on Workers and you can't find a workaround) — STOP, explain the wall, and ask which of the remaining 5 providers to switch to.
  - **File-split produces a regression** (option 2; some interaction stops working after the extraction) — STOP, fix the regression before continuing. Don't ship a release with a working build but a broken UI.
  - **Test suite breaks** — STOP, fix the regression before continuing. The 45 v0.11.78 tests must remain green. In particular, the `player-button-state.test.ts` tests are the canary for the v0.11.78 user-reported bug fix; if option 2 refactor breaks them, the user-visible bug returns.
  - **Session budget running out** — STOP at a clean break point and write the continuation prompt for v0.11.79 to PICK UP FROM that break point.

---

## 8. Recursive checklist

Before you declare v0.11.79 done, verify all of these:

  - [ ] Read `.ai-context.md` (full file, not just Quick Index)
  - [ ] Read `CHANGELOG.md` top 3 entries
  - [ ] Read `INSTALL_GUIDE_v0.11.78.md`
  - [ ] Read SKILL.md files for any deliverable type you'll produce
  - [ ] Asked the operator which of options 1/2/both to pursue; received an explicit answer; documented the choice in the changelog entry
  - [ ] If option 1: Phase 1 done (web-searched all 6 providers AGAINST current docs); Phase 2 done (comparison presented + operator's choice received); Phase 3 done (provider integrated; env vars in `.env.local` + Cloudflare secrets; PII scrub configured; `src/app/error.tsx` boundary exists; tests added)
  - [ ] If option 2: at least one hook + one sub-component extracted per target file; each new file < 500 lines; behaviour identical (v0.11.78 player-button tests still pass)
  - [ ] tsc --noEmit clean
  - [ ] next build clean
  - [ ] opennextjs-cloudflare build clean
  - [ ] npm test passes (no new failures; the 45 v0.11.78 tests still green)
  - [ ] All 4 audit greps return as documented (3 empty, 1 operational hit on JsonLd)
  - [ ] CHANGELOG entry added at top
  - [ ] .ai-context.md version bumped + Quick Index updated (and oldest row archived if > 10)
  - [ ] README banner updated
  - [ ] Old INSTALL_GUIDE removed; new one created
  - [ ] Archive built and verified
  - [ ] present_files called with the new archive
  - [ ] CONTINUATION_PROMPT_v0.11.80.md written (≥1500 words; all 8 sections; recursive checklist; four-backtick fence)

---

## 9. Final reminders

  - **The operator wrote the original PROMPT in Hebrew** with the constraint "אל תקפוץ קדימה". Honour it. For option 1, monitoring research → comparison → operator's choice → integration is the ONLY valid order. For option 2, file-split is more straightforward, but still propose the planned splits before doing them.
  - **The Cloudflare Workers + OpenNext combo has sharp edges** — see Root-Cause Log entries §0.11.77-A, §0.11.78-A, §0.11.74-A, §0.11.72-A for recent examples. Any code that crosses the middleware-rewrite boundary, uses Server Actions, or relies on Next.js's client router has potential for environment-specific failures.
  - **Hebrew is the primary audience.** Every UI surface gets a Hebrew translation in `src/i18n/strings.csv`. UTF-8 BOM on that file is load-bearing — don't accidentally strip it.
  - **The Root-Cause Log is the project's institutional memory.** When you discover something non-obvious, add a `§0.11.79-A` entry. The v0.11.78 entry §0.11.78-A is a good model — it explains the bug AND extracts the general lesson (state flags with "set true at start of async, reset in success/error branch" need a complete enumeration of EVERY exit path; UI elements depending on multiple flags need an unconditional escape hatch for the dominant state).
  - **Bug-fix releases like v0.11.78 are precedent**: when a user reports something broken, prioritise it over previously-briefed work. The operator made that call on v0.11.78 and was right. If anything similar comes up during v0.11.79 work, surface it to the operator immediately rather than burying it.

Good luck with v0.11.79.
````
