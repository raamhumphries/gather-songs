````
# CONTINUATION PROMPT — gather-songs v0.11.90

> **Continuation from**: v0.11.89 (map fixed, ratings root cause +
> m019, rich profile page).
>
> **Project**: gather-songs.com — Hebrew-first Israeli music platform.
> Next.js 15 (App Router) + Supabase + Cloudflare Workers via OpenNext.
> Hebrew UI un-prefixed; English at `/en/...` via middleware rewrite.
> Deploys on push to `main`.
>
> **Operator preferences** (unchanged):
> - **Claude-only work first** (Convention #24); operator work deferred
>   and tracked, never on the critical path unless the operator asks.
> - **Everything documented** — `docs/operational/status-board.md`
>   answers "done / next / waiting".
> - Hebrew step-by-step for manual ops; plain Hebrew explanations.
> - Short approvals. Merge approval covers the release it was given
>   for; ask again for the next. Flow per release: PR → green checks →
>   merge on "yes" → reset branch onto `main` → next items.
> - Before continuing after a planning discussion, the operator asks
>   "is everything we discussed in the plan?" — verify against the
>   status board + design docs and say so explicitly.

---

## §1 — First things to read

1. **`docs/operational/status-board.md`** — START HERE.
2. **`docs/design/ui-improvements.md`** — U-5, U-6 (page guides with
   draft copy for 17 routes).
3. **`docs/design/contract-builder.md`** — parked; don't start unless asked.
4. **`docs/changelog/v0-11-89.md`** — last release.
5. Conventions #22–#25.

---

## §2 — Where v0.11.89 left things

- `package.json` `0.11.89`. Tests: **345 pass / 16 skip / 0 fail**.
- **OT-6 pending**: the operator must run `db/m019_…sql` after v0.11.89
  is live. Until then ratings don't count and the banner field shows
  "available after the update" (`coverSupported` = `'cover_url' in
  profile` on the edit page; a separate tolerant query on the profile
  page). **Ask whether OT-6 was done**; when it is → mark OT-6, U-3, U-4
  ✅ and close the open-issue.
- Map: `src/c/map/basemaps.ts` (keyless OSM + failover; env override =
  OT-5). Not visually verified (tile hosts blocked in the build env) —
  ask the operator how `/map` looks.
- Profile: `ProfileHero`, `ProfileAbout`, `SocialLinks`,
  `ProfileCompleteness`, `ImageUploadField`, `src/lib/profile.ts`.
- Errors: `src/lib/saveError.ts` (`reportSaveError`) for user-visible
  save failures.
- Convention #25: cross-user trigger functions SECURITY DEFINER + pinned
  search_path (test: `trigger-security-definer.test.ts`).

---

## §3 — Next (🤖)

- **0.11.90**: **U-6** first-visit page guide popup on every page —
  draft copy in `docs/design/ui-improvements.md` §U-6 (17 routes);
  localStorage; "?" to reopen; global opt-out; accessible dialog; no
  SEO impact (client-only after mount). Copy goes to translations.csv
  (he + en). Ask the operator to skim the copy table first (one
  question, not blocking).
- **0.11.91**: **U-5** UI pass (first: `songs.play_count` never
  increments — check whether a SECURITY DEFINER RPC is needed → that
  would be 🔗) · **C-5** split `SongProductionChecklist.tsx`.

---

## §4 — Hard constraints

Hebrew RTL primary · no new file > 500 lines · behaviour-preserving
refactors (≥ 345 pass) · no server-side Sentry · `as never` on Supabase
writes · hooks hygiene (no `useState(() =>`, `useRef` with initial
value) · storage invariants · migration discipline (a migration makes an
item 🔗; keep the idempotency test green) · Convention #25 · explicit
columns on guest-reachable `profiles` queries · sanitise before `.or()`
· every user-controlled href through `safeExternalUrl()` ·
Conventions #22/#23/#24.

---

## §5 — Release checklist

Convention #23 (10 items) + #24 (status board). Version files:
`package.json` (+ `npm install --package-lock-only`), `.ai-context.md`,
`CHANGELOG.md` (rotate latest → prior, drop older prior), `README.md`;
delete `INSTALL_GUIDE_v0.11.89.md` → create `v0.11.90` (only what THIS
release needs — if OT-6 is still pending, reference it by ID); delete
this file → create `CONTINUATION_PROMPT_v0.11.91.md`. Audit greps,
tests, `npm run build`, doc-link check. Push → PR → merge on "yes".

End of CONTINUATION_PROMPT_v0.11.90.md.
````
