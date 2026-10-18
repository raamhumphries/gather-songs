````
# CONTINUATION PROMPT — gather-songs v0.11.87

> **Continuation from**: v0.11.86 (Claude-only release: status board +
> Convention #24 + `safeUrlForCss` hardening + AuthModal split +
> React render tests).
>
> **Project**: gather-songs.com — Hebrew-first Israeli music
> platform. Next.js 15 (App Router) + Supabase + Cloudflare Workers
> via OpenNext. Hebrew UI at un-prefixed paths; English at `/en/...`
> via middleware-rewrite. Deploys on push to `main` (GitHub Actions →
> `wrangler deploy`).
>
> **Operator preferences** (updated in v0.11.86):
> - **NEW — work only on things Claude can do alone.** Anything that
>   needs the operator (dashboards, running SQL, accounts, secrets)
>   is deferred and tracked, not put on the critical path. This is
>   Convention #24. The operator can pull any deferred item forward
>   by asking.
> - **NEW — always keep it documented** so "what we did / what we
>   haven't done / what's left" is answerable from one file:
>   `docs/operational/status-board.md`.
> - Explicit step-by-step Hebrew instructions for any manual ops
>   ("אני לא יודע לעשות דברים לבד").
> - Conceptual explanations in plain Hebrew before technical choices.
> - Prefers focused releases; iterates on design decisions.

---

## §1 — First things to read (before answering the operator)

1. **`docs/operational/status-board.md`** — START HERE. Done / 🤖 next
   / 👤 waiting / 🔗 blocked / ❓ decisions, with stable IDs.
2. **`docs/conventions/documentation.md`** — Conventions #22, #23
   (10-item release checklist) and **#24** (who-acts tags).
3. **`docs/operational/deferred-work.md`** — full spec per item, each
   with a **Who acts** line.
4. **`docs/operational/open-issues.md`** — operator blockers (all `OT-N`).
5. **`docs/changelog/v0-11-86.md`** — last release in full.
6. **`docs/INDEX.md`** — master navigator.

---

## §2 — Where v0.11.86 left things

- **`package.json`** at `0.11.86`. New dev deps:
  `@testing-library/react`, `@testing-library/dom`,
  `@testing-library/user-event`.
- **Test suite**: 209 pass / 16 skip / 0 fail.
- **`AuthModal.tsx`**: 621 lines. `ConfirmationPendingRecovery.tsx`
  owns the resend state and is reset by unmounting.
- **Render-test pattern** (new): async server components are rendered
  by `vi.mock('@/i18n/serverT')` + `render(await Component())`; client
  components by mocking `@/i18n/I18nProvider` and `@/lib/sb/client`.
  See `src/test/*.render.test.tsx`.
- **Conventions**: 24.
- **Deploy decision D-1**: v0.11.86 lives on the session branch.
  Ask whether it has been merged to `main` before assuming it is live.
- **Operator tasks still open** (deferred, do NOT require them):
  OT-1 email delivery (Resend) · OT-2 Google OAuth publish · OT-3 test
  Supabase project · OT-4 domain warming (after OT-1). Guides in
  `docs/operator-tasks/`.

---

## §3 — What to offer the operator (🤖 items only, per Convention #24)

From the status board's 🤖 table:

1. **C-1 🔍 Site-wide search bar** — medium (6–10 h). No migration:
   two parallel queries on public columns (explicit column list on
   `profiles`, never `SELECT *`). Unblocks JSON-LD `SearchAction`.
   Recommended primary.
2. **C-2 🧪 `<SectionTile>` hover-reveal test** — small (1 h). Good
   side brief.

Present these in Hebrew, recommend C-1 + C-2, and wait for the pick.
Mention 🔗/👤 items only as "waiting on you when you're ready", never
as a step of the release. If the operator reports finishing an OT
task, update the board (Convention #24 step 5) before anything else.

If a 🤖 item turns out to need a migration or dashboard change midway,
stop, re-tag it 🔗 on the board, and tell the operator.

---

## §4 — Hard constraints (unchanged)

1. Hebrew RTL primary, English LTR secondary.
2. No new source files over 500 lines.
3. Behaviour-preserving changes for refactored components
   (CreatorMap, ListeningMode, AuthModal). Total ≥ 209 pass.
4. No server-side Sentry (Convention #21).
5. Supabase write payloads end with `as never` (Convention #1).
6. React hooks hygiene (Conventions #2–#5).
7. Storage: `song-files` private + signed URLs; `avatars` +
   `song-covers` public.
8. Migration discipline (Convention #19) — and any new migration
   makes the item 🔗 (operator must run it).
9. Privacy redaction in Sentry `extra` / `tags`.
10. `profiles` SELECT hygiene — never `SELECT *` on guest-reachable
    queries.
11. Convention #22 — never shorten history; split/move it.
12. Convention #23 — the 10-item release checklist.
13. Convention #24 — status board + who-acts tags + permanent `OT-N`
    guides.
14. Auth state fields go through `resetTransientState()` in
    `AuthModal.tsx`; state owned by a sub-component resets by
    unmounting.

---

## §5 — How to start

```bash
npm install
npx tsc --noEmit       # 0 errors
npm test               # 209 pass / 16 skip / 0 fail
```

Then read the status board and ask the operator (in Hebrew) which 🤖
item to do.

---

## §6 — Release checklist (Convention #23 + #24)

1. `docs/changelog/v0-11-87.md` + INDEX row + root `CHANGELOG.md`
   (rotate latest → prior) + `.ai-context.md` version/date.
2. State files: **`status-board.md`** (move done → ✅, bump date),
   `deferred-work.md`, `open-issues.md`, `component-map.md`, and
   `permission-model.md` / `storage-buckets*.md` only if touched.
3. New convention only if a new pattern emerged (both INDEX tables).
4. Root-cause entry only if a bug was documented.
5. No new source file over 500 lines.
6. Version bump in `package.json`, `.ai-context.md`, `CHANGELOG.md`,
   `README.md`; delete `INSTALL_GUIDE_v0.11.86.md` → create
   `INSTALL_GUIDE_v0.11.87.md` (only what THIS release needs; pending
   OT tasks referenced by ID, never re-required); delete this file →
   create `CONTINUATION_PROMPT_v0.11.88.md`.
7. Audit:
   ```bash
   npx tsc --noEmit
   npm test
   grep -rn 'useRef<[^>]*>()' src/ --include='*.tsx' --include='*.ts'   # 0
   grep -rn 'useState(() =>' src/ --include='*.tsx' --include='*.ts'    # 0
   grep -rn 'console\.log' src/ --include='*.tsx' --include='*.ts'      # 0
   grep -rn 'dangerouslySetInnerHTML=' src/ --include='*.tsx'           # 1 (JsonLd.tsx)
   ```
8. `grep -h "0\.11\.87" package.json README.md .ai-context.md CHANGELOG.md`
9. Doc link integrity script (0 broken) — see Convention #23.
10. Delivery: commit + push to the session branch (archive packaging
    applies only if the operator asks for a zip).

End of CONTINUATION_PROMPT_v0.11.87.md.
````
