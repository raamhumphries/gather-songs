````
# CONTINUATION PROMPT — gather-songs v0.11.91

> **Continuation from**: v0.11.90 (page guides on every page + deploy
> pipeline cleanup).
>
> **Project**: gather-songs.com — Hebrew-first Israeli music platform.
> Next.js 15 (App Router) + Supabase + Cloudflare Workers via OpenNext.
> Hebrew UI un-prefixed; English at `/en/...` via middleware rewrite.
> **Production deploys through Cloudflare Workers Builds** on push to
> `main` (the GitHub Actions workflow is manual-only since v0.11.90 —
> §0.11.90-A; don't put it back on push).
>
> **Operator preferences** (unchanged):
> - Claude-only work first (Convention #24); operator tasks are deferred
>   and listed in a recommended order on the status board. The operator
>   explicitly deferred OT-6 (run `m019`) — don't push them to do it.
> - Everything documented; status board answers "done / next / waiting".
> - Hebrew step-by-step for manual ops; plain Hebrew explanations.
> - Short approvals ("כן, תמזג ותמשיך ל־X"). Flow per release: PR →
>   green checks → merge on "yes" → reset branch onto `main` → next.
> - Before continuing after planning talk, they ask "is everything we
>   discussed in the plan?" — check the status board + design docs and
>   answer explicitly.

---

## §1 — First things to read

1. `docs/operational/status-board.md` — START HERE.
2. `docs/design/ui-improvements.md` — U-5 (UI pass) is next.
3. `docs/design/contract-builder.md` — parked; only if asked.
4. `docs/changelog/v0-11-90.md`. Conventions #22–#25.

---

## §2 — Where v0.11.90 left things

- `package.json` `0.11.90`. Tests: **403 pass / 16 skip / 0 fail**.
- v0.11.90 also fixed: map filter z-index (§0.11.90-C), reviews list
  resync (§0.11.90-B — grep other client lists for `useState(initial…)`
  in the U-5 pass), song rating removal.
- Page guides: `src/lib/pageGuides.ts` (route → key, state helpers,
  `GUIDE_POINTS`), `src/c/lay/PageGuide.tsx` (layout-mounted dialog),
  `src/c/lay/PageGuideButton.tsx` (Navbar "?"). Copy: `guide.*` in
  translations.csv — the test requires exactly `GUIDE_POINTS[key]`
  `doN` rows per page. A new page with a guide = add to
  `STATIC_ROUTES`/patterns + `GUIDE_POINTS` + CSV rows.
- Visual checks are possible locally: `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9
  NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy npx next dev -p 3123` + playwright-core
  (installed in the scratchpad) with `/opt/pw-browsers/chromium`. Data
  pages render empty; tile / CDN hosts are blocked.
- Still pending on the operator (deferred): OT-6 (m019 — ratings +
  banner), OT-2, OT-1, OT-4, OT-3, OT-5.

---

## §3 — Next (🤖)

- **0.11.91**: **U-5** UI pass, part 1 — page by page, concrete fixes;
  first known item: `songs.play_count` never increments (check whether
  it needs a SECURITY DEFINER RPC → that part would be 🔗; Convention
  #25) · **C-5** split `SongProductionChecklist.tsx` (958 lines) with the
  behaviour-lock-first method.
- Then **C-6** (`UploadSongForm.tsx`), more U-5 parts.

---

## §4 — Hard constraints

Hebrew RTL primary · no new file > 500 lines · behaviour-preserving
refactors (≥ 403 pass) · no server-side Sentry · `as never` on Supabase
writes · hooks hygiene · storage invariants · migration discipline · #25
(SECURITY DEFINER on cross-user triggers) · explicit columns on
guest-reachable `profiles` queries · sanitise before `.or()` · user hrefs
via `safeExternalUrl()` · Conventions #22/#23/#24.

---

## §5 — Release checklist

Convention #23 (10 items) + #24. Version files: `package.json`
(+ `npm install --package-lock-only`), `.ai-context.md`, `CHANGELOG.md`
(rotate), `README.md`; delete `INSTALL_GUIDE_v0.11.90.md` → create
`v0.11.91`; delete this file → create `CONTINUATION_PROMPT_v0.11.92.md`.
Audit greps, tests, `npm run build`, doc links. Push → PR → merge on "yes".

End of CONTINUATION_PROMPT_v0.11.91.md.
````
