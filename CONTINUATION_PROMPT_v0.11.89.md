````
# CONTINUATION PROMPT — gather-songs v0.11.89

> **Continuation from**: v0.11.88 (Navbar split C-3 + search phase 2
> C-4). Claude-only release.
>
> **Project**: gather-songs.com — Hebrew-first Israeli music
> platform. Next.js 15 (App Router) + Supabase + Cloudflare Workers
> via OpenNext. Hebrew UI at un-prefixed paths; English at `/en/...`
> via middleware-rewrite. Deploys on push to `main` (GitHub Actions →
> `wrangler deploy`; Cloudflare Workers Builds + a legacy Netlify
> preview also post checks on PRs).
>
> **Operator preferences** (unchanged):
> - **Work only on things Claude can do alone** (Convention #24).
>   Operator work (dashboards, SQL, accounts, secrets) is deferred and
>   tracked, never on the critical path.
> - **Keep it documented**: `docs/operational/status-board.md` answers
>   "what we did / haven't done / what's left".
> - Hebrew step-by-step for any manual ops; plain-Hebrew explanations.
> - Short approvals ("כן, תמזג ותמשיך ל־X ו־Y"). An approval to merge
>   covers the release it was given for; ask again for the next one.
>   Each release so far: open PR → wait for green checks → merge on
>   "yes" → reset the session branch onto `main` → next items.

---

## §1 — First things to read

1. **`docs/operational/status-board.md`** — START HERE.
2. **`docs/conventions/documentation.md`** — #22, #23, #24.
3. **`docs/operational/deferred-work.md`** — incl. the v0.11.88
   "Source files over the 500-line limit" table.
4. **`docs/changelog/v0-11-88.md`** — last release in full.

---

## §2 — Where v0.11.88 left things

- **`package.json`** at `0.11.88`. No dependency changes.
- **Test suite**: 291 pass / 16 skip / 0 fail.
- **Navbar**: 342 lines; `UserMenu.tsx`, `MobileNavMenu.tsx`,
  `navTypes.ts`. Behaviour lock `src/test/navbar.render.test.tsx`.
- **Search**: `searchSite()` = round 1 tag lookups (`song_tags`,
  `profile_expertise_tags`) → round 2 songs/creators with
  `id.in.(…)`; UUID-only ids; `matched_tag` → `#tag` chip.
- **Rules carried**: sanitise before `.or()`; helpers taking a
  Supabase client use `ReturnType<typeof createClient>`.
- **Split method** (used on Navbar): behaviour-lock render test on the
  CURRENT file → split → same test unchanged. If used again for C-5 /
  C-6, promote it to Convention #25.
- **Deploy decision D-1**: v0.11.88 on the session branch / PR — check
  whether it was merged.
- **Operator tasks still open** (deferred): OT-1 … OT-4.

---

## §3 — What to do next

The plan changed at the end of v0.11.88 (operator UI report + answers).
Read **`docs/design/ui-improvements.md`** first. Planned path:

- **0.11.89**: **U-1** map basemap (urgent) · **U-3** ratings — write
  `db/m019_*.sql` (recreate `update_creator_review_stats` and
  `update_song_rating_stats` as `SECURITY DEFINER SET search_path =
  public, pg_temp`, backfill all averages/counts; add
  `profiles.cover_url`), its OT-6 guide (Hebrew step-by-step), and
  **U-3a** (surface real save errors + a static test that cross-user
  trigger functions are SECURITY DEFINER) · **U-2 + U-4** rich profile
  (contact button, about card, social links, summary, completeness,
  banner, rebuilt edit form). Needs decision **D-3** (operator agrees to
  run m019) — the banner and ratings depend on it; everything else
  ships without it. Remember the migration-idempotency test.
- **0.11.90**: **U-6** page guide popups (draft copy in the design doc).
- **0.11.91**: **U-5** UI pass (first: `play_count` never increments) ·
  **C-5** split.
- **Contracts (K-0 … K-4)**: parked by the operator — do NOT start
  unless asked. Design: `docs/design/contract-builder.md`.

## §4 — Hard constraints (unchanged; see v0.11.88 prompt history)

Hebrew RTL primary · no new file > 500 lines · behaviour-preserving
refactors (≥ 291 pass) · no server-side Sentry · `as never` on
Supabase writes · hooks hygiene · storage invariants · migration
discipline (a migration makes an item 🔗) · Sentry redaction ·
explicit columns on guest-reachable `profiles` queries, never
`profile_private` from search · Conventions #22/#23/#24 ·
`resetTransientState()` in AuthModal · sanitise before `.or()`.

---

## §5 — How to start

```bash
npm install
npx tsc --noEmit       # 0 errors
npm test               # 291 pass / 16 skip / 0 fail
```

---

## §6 — Release checklist

Same 10 items as Convention #23 (+ #24 status board). Version files:
`package.json` (+ `npm install --package-lock-only`), `.ai-context.md`,
`CHANGELOG.md` (rotate latest → prior, drop older prior), `README.md`;
delete `INSTALL_GUIDE_v0.11.88.md` → create `v0.11.89`; delete this
file → create `CONTINUATION_PROMPT_v0.11.90.md`. Audit greps, tests,
`npm run build`, doc-link check. Push; open the PR; merge only on the
operator's "yes".

End of CONTINUATION_PROMPT_v0.11.89.md.
````
