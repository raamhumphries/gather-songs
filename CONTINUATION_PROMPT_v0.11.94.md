````
# CONTINUATION PROMPT — gather-songs v0.11.94

> **Continuation from**: v0.11.93 (song versions, S-2 — m021 + owner
> versions manager + versions on the song page).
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
>   explicitly deferred OT-6 (`m019`), OT-7 (`m020`) and OT-8 (`m021`) —
  don't push them to do it.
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
4. `docs/design/song-page.md` — the song page plan (S-1 ✅, S-2 ✅ code).
5. `docs/changelog/v0-11-93.md`. Conventions #22–#25.

---

## §2 — Where v0.11.93 left things

- `package.json` `0.11.93`. Tests: **516 pass / 16 skip / 0 fail**.
- Song page: `src/app/songs/[id]/page.tsx` composes `src/c/sng/page/*`.
  Listen items (`buildListenItems` in `src/lib/songPage.ts`): "the
  original" (song media) + versions (m021); `?v=<item>&s=<source>`, old
  `?v=<source>` links still work. Only the played file is signed.
- Versions: `db/m021_song_versions.sql` (NOT run yet — OT-8);
  `getSongVersions` returns `installed: false` on a missing table, so the
  site behaves like v0.11.92 until it runs. Owner manager
  `/songs/[id]/versions` (`src/c/sng/versions/*`, drafts / validation in
  `src/lib/songVersions.ts`). Version audio = non-primary `song_files` rows
  (§0.11.93-A — no storage policy changes).
- Operator pending (deferred): OT-6 + OT-7 + OT-8 (three SQL files), OT-2,
  OT-1, OT-4, OT-3, OT-5.
- Visual checks: temporary `src/app/zz-…` preview with sample data (never
  committed) + `npx next dev` with dummy Supabase env + playwright-core
  (`/opt/pw-browsers/chromium`).

---

## §3 — Next (🤖)

- **0.11.94**: **C-6** split `UploadSongForm.tsx` (730) behaviour-lock-first
  · **S-3** "the song's journey" — list / timeline toggle in the versions
  column (dates from `recorded_on`).
- Then S-5 docked mobile player, S-4 compare two versions, S-8 waveform;
  S-6 sing-along needs F-1 (migration), S-7 chords needs a column.

---

## §4 — Hard constraints

Hebrew RTL primary · no new file > 500 lines · behaviour-preserving
refactors (≥ 516 pass) · no server-side Sentry · `as never` on Supabase
writes · hooks hygiene · storage invariants · migration discipline · #25
(SECURITY DEFINER on cross-user triggers) · explicit columns on
guest-reachable `profiles` queries · sanitise before `.or()` · user hrefs
via `safeExternalUrl()` · Conventions #22/#23/#24.

---

## §5 — Release checklist

Convention #23 (10 items) + #24. Version files: `package.json`
(+ `npm install --package-lock-only`), `.ai-context.md`, `CHANGELOG.md`
(rotate), `README.md`; delete `INSTALL_GUIDE_v0.11.93.md` → create
`v0.11.94`; delete this file → create `CONTINUATION_PROMPT_v0.11.95.md`.
Audit greps, tests, `npm run build`, doc links. Push → PR → merge on "yes".

End of CONTINUATION_PROMPT_v0.11.94.md.
````
