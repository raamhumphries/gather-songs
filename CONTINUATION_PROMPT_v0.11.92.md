````
# CONTINUATION PROMPT — gather-songs v0.11.92

> **Continuation from**: v0.11.91 (song play counter + checklist split
> and fixes).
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
4. `docs/changelog/v0-11-91.md`. Conventions #22–#25.

---

## §2 — Where v0.11.91 left things

- `package.json` `0.11.91`. Tests: **437 pass / 16 skip / 0 fail**.
- Play counter: `src/lib/playCount.ts` (once per song per session, never
  throws) → `record_song_play` (`db/m020_song_play_count.sql`, not yet run
  — OT-7). Counted from `SongPlayer` (native audio, `songId` prop) and
  `ListeningMode` (`isPlaying`). Shown on the song page when > 0.
- `SongProductionChecklist.tsx` split (295 lines + `src/c/sng/checklist/`);
  lock test `song-production-checklist.render.test.tsx`. Notes are
  owner-only on the page; API-level privacy = 🔗 F-5 (needs a migration).
- Known minor checklist leftovers (not fixed, low value): `fetchItems` deps
  omit `t`; text inputs hardcode `dir="rtl"`; a comment mentions a
  non-existent "Blocked" status.
- Client-list resync audit (from §0.11.90-B): the other `useState(initial…)`
  lists either resync already (DashboardClient, MapPageClient) or are form /
  locally-owned state (MessagesClient keeps optimistic sends; remounts on
  navigation) — no change needed.
- Page guides (v0.11.90): `src/lib/pageGuides.ts`, `src/c/lay/PageGuide.tsx`.
- Visual checks: `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:9
  NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy npx next dev -p 3123` + playwright-core
  with `/opt/pw-browsers/chromium`. 13 static routes clean at 390 px.
- Still pending on the operator (deferred): OT-6 + OT-7 (two SQL files),
  OT-2, OT-1, OT-4, OT-3, OT-5.

---

## §3 — Next (🤖)

- **0.11.92**: **C-6** split `UploadSongForm.tsx` (730 lines) with the
  behaviour-lock-first method · **U-5** part 2 — data-driven pages (song,
  profile, inbox, dash); ask the operator for phone screenshots if they
  want, don't require them.
- Then the next file from the 500-line table in deferred-work.

---

## §4 — Hard constraints

Hebrew RTL primary · no new file > 500 lines · behaviour-preserving
refactors (≥ 437 pass) · no server-side Sentry · `as never` on Supabase
writes · hooks hygiene · storage invariants · migration discipline · #25
(SECURITY DEFINER on cross-user triggers) · explicit columns on
guest-reachable `profiles` queries · sanitise before `.or()` · user hrefs
via `safeExternalUrl()` · Conventions #22/#23/#24.

---

## §5 — Release checklist

Convention #23 (10 items) + #24. Version files: `package.json`
(+ `npm install --package-lock-only`), `.ai-context.md`, `CHANGELOG.md`
(rotate), `README.md`; delete `INSTALL_GUIDE_v0.11.91.md` → create
`v0.11.92`; delete this file → create `CONTINUATION_PROMPT_v0.11.93.md`.
Audit greps, tests, `npm run build`, doc links. Push → PR → merge on "yes".

End of CONTINUATION_PROMPT_v0.11.92.md.
````
