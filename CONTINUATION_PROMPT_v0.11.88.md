````
# CONTINUATION PROMPT — gather-songs v0.11.88

> **Continuation from**: v0.11.87 (site-wide search C-1 + landing
> hover-reveal test C-2). Claude-only release.
>
> **Project**: gather-songs.com — Hebrew-first Israeli music
> platform. Next.js 15 (App Router) + Supabase + Cloudflare Workers
> via OpenNext. Hebrew UI at un-prefixed paths; English at `/en/...`
> via middleware-rewrite. Deploys on push to `main` (GitHub Actions →
> `wrangler deploy`).
>
> **Operator preferences** (unchanged from v0.11.86):
> - **Work only on things Claude can do alone** (Convention #24).
>   Anything needing the operator (dashboards, SQL, accounts,
>   secrets) is deferred and tracked, never on the critical path. The
>   operator can pull any deferred item forward by asking.
> - **Keep it documented**: "what we did / haven't done / what's
>   left" must be answerable from `docs/operational/status-board.md`.
> - Explicit step-by-step Hebrew instructions for any manual ops.
> - Plain-Hebrew explanations before technical choices.
> - The operator answers short ("כן, תמזג ותמשיך ל־C-1 ו־C-2"). An
>   approval to merge covers the release it was given for; ask again
>   for the next one.

---

## §1 — First things to read

1. **`docs/operational/status-board.md`** — START HERE.
2. **`docs/conventions/documentation.md`** — #22, #23 (release
   checklist), #24 (who-acts tags).
3. **`docs/operational/deferred-work.md`** — spec per item, each with
   a **Who acts** line.
4. **`docs/changelog/v0-11-87.md`** — last release in full.
5. **`docs/operational/open-issues.md`** — operator blockers (`OT-N`).

---

## §2 — Where v0.11.87 left things

- **`package.json`** at `0.11.87`. No dependency changes vs v0.11.86.
- **Test suite**: 272 pass / 16 skip / 0 fail.
- **Search**: `src/lib/search.ts` (`sanitizeSearchTerm` + `searchSite`),
  `src/c/search/` (`NavSearch`, `SearchResultList`),
  `src/app/search/page.tsx`. **Rule**: any user text interpolated into
  a PostgREST `.or()` filter goes through `sanitizeSearchTerm()` —
  `.or()` takes raw filter syntax. If a second `.or()` caller appears,
  promote this to Convention #25.
- **Supabase client typing**: helpers that accept a client use
  `ReturnType<typeof createClient>` from `@/lib/sb/client` —
  `@supabase/ssr`'s generics don't match `SupabaseClient<Database>`.
- **Render-test patterns**: server pages/components → mock
  `@/i18n/serverT` (+ `@/lib/sb/server`) and `render(await Page(...))`;
  client components → mock `@/i18n/I18nProvider`, `@/lib/sb/client`,
  `next/navigation`; FocusTrap → pass-through mock (happy-dom has no
  layout for tabbable detection).
- **`Navbar.tsx`**: 551 lines (over the 500 limit) → item **C-3**.
- **Deploy decision D-1**: v0.11.87 is on the session branch / PR.
  Check whether it has been merged before assuming it is live.
- **Operator tasks still open** (deferred): OT-1 email delivery ·
  OT-2 Google OAuth publish · OT-3 test Supabase project · OT-4 domain
  warming (after OT-1).

---

## §3 — What to offer the operator (🤖 only)

1. **C-3 ✂️ Split `Navbar.tsx`** — small (1–2 h). Extract
   `<UserMenu>` + `<MobileNavMenu>`; behaviour identical. Good side
   brief, and it clears a size-rule violation.
2. **C-4 🔍 Search phase 2** — medium (3–5 h): song tags, creator
   expertise, city. First verify `song_tags` is guest-readable for
   public songs; if a new policy is needed, re-tag 🔗 and stop.

Recommend **C-3 + C-4** together. Present in Hebrew, wait for the pick.
Mention 👤/🔗 items only as "waiting when you're ready".

---

## §4 — Hard constraints (unchanged)

1. Hebrew RTL primary, English LTR secondary.
2. No new source files over 500 lines.
3. Behaviour-preserving refactors (CreatorMap, ListeningMode,
   AuthModal, Navbar). Total ≥ 272 pass.
4. No server-side Sentry (Convention #21).
5. Supabase write payloads end with `as never` (Convention #1).
6. React hooks hygiene (Conventions #2–#5).
7. Storage: `song-files` private + signed URLs; `avatars` +
   `song-covers` public.
8. Migration discipline (Convention #19) — a new migration makes the
   item 🔗.
9. Privacy redaction in Sentry `extra` / `tags`.
10. `profiles` SELECT hygiene — explicit columns, never `SELECT *` on
    guest-reachable queries; never touch `profile_private` from search.
11. Convention #22 — never shorten history; split/move it.
12. Convention #23 — the 10-item release checklist.
13. Convention #24 — status board + who-acts tags + permanent `OT-N`
    guides.
14. Auth state: `resetTransientState()` in AuthModal; sub-component
    state resets by unmounting.
15. Sanitise before `.or()` (see §2).

---

## §5 — How to start

```bash
npm install
npx tsc --noEmit       # 0 errors
npm test               # 272 pass / 16 skip / 0 fail
```

Then read the status board and ask the operator (in Hebrew) which 🤖
item to do.

---

## §6 — Release checklist (Convention #23 + #24)

1. `docs/changelog/v0-11-88.md` + INDEX row + root `CHANGELOG.md`
   (rotate latest → prior, drop the older prior) + `.ai-context.md`.
2. State files: **`status-board.md`** (done → ✅, bump date),
   `deferred-work.md`, `open-issues.md`, `component-map.md`, and
   `permission-model.md` / `storage-buckets*.md` only if touched.
3. New convention only if a new pattern emerged (both INDEX tables).
4. Root-cause entry only if a bug was documented.
5. No new source file over 500 lines.
6. Version bump in `package.json`, `.ai-context.md`, `CHANGELOG.md`,
   `README.md`; delete `INSTALL_GUIDE_v0.11.87.md` → create
   `INSTALL_GUIDE_v0.11.88.md` (only what THIS release needs); delete
   this file → create `CONTINUATION_PROMPT_v0.11.89.md`.
7. Audit:
   ```bash
   npx tsc --noEmit
   npm test
   grep -rn 'useRef<[^>]*>()' src/ --include='*.tsx' --include='*.ts'   # 0
   grep -rn 'useState(() =>' src/ --include='*.tsx' --include='*.ts'    # 0
   grep -rn 'console\.log' src/ --include='*.tsx' --include='*.ts'      # 0
   grep -rn 'dangerouslySetInnerHTML=' src/ --include='*.tsx'           # 1 (JsonLd.tsx)
   ```
8. `grep -h "0\.11\.88" package.json README.md .ai-context.md CHANGELOG.md`
9. Doc link integrity script (0 broken) — see Convention #23.
10. Delivery: commit + push to the session branch; open the PR and
    merge only with the operator's "yes" for that release.

End of CONTINUATION_PROMPT_v0.11.88.md.
````
