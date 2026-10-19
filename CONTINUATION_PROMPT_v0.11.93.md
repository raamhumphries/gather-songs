````
# CONTINUATION PROMPT — gather-songs v0.11.93

> **Continuation from**: v0.11.92 (new song page, S-1 — the "combined"
> layout the operator picked from a design canvas).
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
>   explicitly deferred OT-6 (run `m019`) and OT-7 (run `m020`) — don't
  push them to do it.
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
4. `docs/design/song-page.md` — the song page plan (S-1 ✅, S-2 next).
5. `docs/changelog/v0-11-92.md`. Conventions #22–#25.

---

## §2 — Where v0.11.92 left things

- `package.json` `0.11.92`. Tests: **471 pass / 16 skip / 0 fail**.
- Song page: `src/app/songs/[id]/page.tsx` (394 lines) composes
  `src/c/sng/page/*` (SongHero, SongSaveShare, SongVersionsPanel, SongTabs,
  SongSidePanel, KeepListening). Pure helpers `src/lib/songPage.ts`; server
  reads `src/lib/songPageData.ts`. "Versions" today = ways to listen
  (file / suno / youtube / spotify) picked by `?v=`; team = production
  checklist people.
- Design canvas (operator's private artifact) holds options A/B/C and the
  combined board; the combined board is the target for S-2…S-8.
- Play counter (`m020`, OT-7) and ratings (`m019`, OT-6) still wait on the
  operator — deferred by them.
- Visual checks: a temporary `src/app/zz-…` preview page with sample data
  (never committed) + `npx next dev` with dummy Supabase env + playwright-core
  (`/opt/pw-browsers/chromium`).

---

## §3 — Next (🤖 / 🔗)

- **0.11.93 — S-2 real versions**: migration `m021` (`song_versions`: song_id,
  title, kind enum demo/acoustic/full/remix/other, recorded_on, source = file
  path or URL, about; `song_version_credits`: version_id, profile or name,
  role) with owner-only writes + public read on public songs (RLS; #25 if any
  trigger writes cross-user). Code inert until it runs: the versions panel
  falls back to today's sources. New operator task OT-8 with a guide.
  Then the side panel's team / about follow the chosen version.
- Then **C-6** split `UploadSongForm.tsx` (730), S-3 journey view, S-5
  docked mobile player.

---

## §4 — Hard constraints

Hebrew RTL primary · no new file > 500 lines · behaviour-preserving
refactors (≥ 471 pass) · no server-side Sentry · `as never` on Supabase
writes · hooks hygiene · storage invariants · migration discipline · #25
(SECURITY DEFINER on cross-user triggers) · explicit columns on
guest-reachable `profiles` queries · sanitise before `.or()` · user hrefs
via `safeExternalUrl()` · Conventions #22/#23/#24.

---

## §5 — Release checklist

Convention #23 (10 items) + #24. Version files: `package.json`
(+ `npm install --package-lock-only`), `.ai-context.md`, `CHANGELOG.md`
(rotate), `README.md`; delete `INSTALL_GUIDE_v0.11.92.md` → create
`v0.11.93`; delete this file → create `CONTINUATION_PROMPT_v0.11.94.md`.
Audit greps, tests, `npm run build`, doc links. Push → PR → merge on "yes".

End of CONTINUATION_PROMPT_v0.11.93.md.
````
