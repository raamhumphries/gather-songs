````
# CONTINUATION PROMPT — gather-songs v0.11.86

> **Continuation from**: v0.11.85 (Email verification via external SMTP
> + confirmation-pending recovery UI). Enabled real email delivery
> end-to-end for signup + password-reset flows.
>
> **Project**: gather-songs.com — Hebrew-first Israeli music
> platform. Next.js 15 (App Router) + Supabase + Cloudflare Workers
> via OpenNext. Hebrew UI at un-prefixed paths; English at `/en/...`
> via middleware-rewrite.
>
> **Operator preferences carried forward** (unchanged from v0.11.85):
> - Explicit step-by-step Hebrew instructions for manual ops
>   ("אני לא יודע לעשות דברים לבד").
> - Conceptual explanations in plain Hebrew before technical
>   choices.
> - Prefers focused single-primary-brief releases when possible.
> - Iterates on design decisions — expect the shape of a brief to
>   evolve during planning.
> - Willing to invest in real operational infrastructure when it
>   removes a functional blocker (as demonstrated in v0.11.85 by
>   choosing Resend setup over disabling email confirmation).

---

## §1 — First things to read (before answering the operator)

1. **`.ai-context.md`** at the repo root — slim ~110-line redirector.
2. **`docs/INDEX.md`** — master "when to read what" navigator.
3. **`docs/operational/open-issues.md`** — what's blocked.
4. **`docs/operational/deferred-work.md`** — what's queued (updated
   after v0.11.85 to add two new items: locale-aware email templates,
   sender-domain reputation warming).
5. **`docs/changelog/INDEX.md`** — one-line-per-release table.
6. **`docs/changelog/v0-11-85.md`** — full detail of the last release.
7. **`docs/conventions/documentation.md`** — Convention #23 (the
   10-item per-release checklist). Read in full before cutting the
   next release.
8. **`docs/root-cause-log/entries.md`** — top entry `§0.11.85-A`
   documents the SMTP diagnosis. If the operator reports any
   auth/email complaint in v0.11.86 territory, this is the first
   place to look before assuming a new bug.

---

## §2 — Where v0.11.85 left things

- **`package.json`** at version `0.11.85`. No dep changes vs v0.11.84.
- **`src/c/auth/AuthModal.tsx`** grew from 586 → 698 lines. Three
  new state fields, one reset helper, one resend handler. Under the
  1000-line "must extract" threshold; if it grows again, the natural
  extraction is a `ConfirmationPendingRecovery` sub-component owning
  the three new state fields.
- **`src/i18n/translations.csv`** — 1 reworded key
  (`auth.success_email_confirm`) + 5 new keys
  (`auth.check_spam_hint`, `auth.resend_email_button`,
  `auth.resend_email_sending`, `auth.resend_email_sent`,
  `auth.resend_email_error`).
- **New test**: `src/test/auth-modal-i18n-keys.test.ts` — 8 pure-text
  assertions matching the `landing-i18n-keys.test.ts` pattern.
- **Convention count**: 23 (unchanged).
- **Test suite**: 198 pass / 16 skip / 0 fail (up from 190/16/0).
- **`profiles` RLS hardening (m018)**: still the pending piece
  documented in the quality bar.
- **Operational work by the operator** was required (Resend account +
  DNS + Supabase Dashboard). Full walkthrough in
  `INSTALL_GUIDE_v0.11.85.md`. If the operator did NOT complete
  those steps yet, the code UI still works — the resend button will
  return Supabase's "Confirm email disabled" error or an SMTP error.
  Ask before assuming the setup is done.

---

## §3 — Deferred Work backlog (operator picks 1-2)

Full list lives in `docs/operational/deferred-work.md`. Summary:

1. **🛡️ `safeUrlForCss()` hardening** — reject `//host` URLs.
   Trivial — 30 minutes. (Still open. Recommended as small side
   brief with any medium-sized primary — this recommendation has
   carried across three releases now.)
2. **🎤 LRC karaoke** — DB migration m019 + parser + Listening
   Mode integration. 5-8 hours.
3. **🔍 Site-wide search bar** — Navbar UI + Supabase RPC/view.
   6-10 hours.
4. **🧪 Un-skipping 16 stub tests** — needs `gather-songs-test`
   Supabase project. 2-3 hours once provisioned.
5. **⭐ Profile review system phase 2** — 4-6 hours.
6. **🧪 React-component test infrastructure** — add
   `@testing-library/react` + one snapshot test for the landing
   composition. 2-3 hours.
7. **📧 Locale-aware email templates (NEW in v0.11.85)** — Supabase
   templates are global. Currently Hebrew; when English users start
   hitting register/reset, need a workaround. Small (bilingual
   template) to medium (Edge Function).
8. **📈 Sender-domain reputation warming (NEW in v0.11.85)** — not
   a code item; watch Resend Logs, ask beta users to mark as "not
   spam" in the first week. Zero implementation cost, ongoing
   attention.

**Recommendation for how to open**: present these items in Hebrew
and ask the operator to pick 1-2 for v0.11.86. Do NOT autonomously
pick. Item #1 remains a good "small side brief" pair with any
medium-sized primary.

**Signal**: the operator was willing to invest real operational
work in v0.11.85 (~30 min of Resend + DNS setup) to make email
verification actually work. If they surface another "X isn't
working" that turns out to be operationally-driven rather than
code-driven, ask before assuming disable-the-feature is the right
path — v0.11.85 showed they'd rather fix the root cause.

---

## §4 — Hard constraints (unchanged from v0.11.85)

1. **Hebrew RTL primary, English LTR secondary.**
2. **No new source files over 500 lines.** AuthModal is now at
   698 (grew this release); next non-trivial change to it should
   extract at least one sub-component. Do not silently keep growing.
3. **Behaviour-preserving changes** for previously-refactored
   components (CreatorMap, ListeningMode). Test canaries must stay
   green. Total ≥198 pass now (was ≥190 before v0.11.85).
4. **No server-side Sentry** (Convention #21).
5. **Supabase write convention (#1)**: `.update / .insert / .upsert
   / .rpc` payloads end with `as never`.
6. **React hooks hygiene** (Conventions #2–#5).
7. **Storage policy invariants**: `song-files` private with signed
   URLs; `avatars` + `song-covers` public.
8. **Migration discipline** (Convention #19).
9. **Privacy redaction non-negotiable**. Sentry `extra` / `tags`
   redact sensitive keys.
10. **`profiles` SELECT hygiene**: never `SELECT *` in
    guest-reachable queries.
11. **Convention #22** — never shorten history; split it.
12. **Convention #23** — every release runs the 10-item
    maintenance checklist.
13. **NEW in v0.11.85 (informal)**: auth-related state fields go
    through the `resetTransientState()` helper in `AuthModal.tsx`.
    If a new state field is added (MFA flag, referral code, etc.),
    add it to the reset helper too — that's the pattern that keeps
    mode switches clean.

---

## §5 — How to start

```bash
# 1. Read the skill manifests (if you're an AI)
view /mnt/skills/public/file-reading/SKILL.md
view /mnt/skills/public/frontend-design/SKILL.md   # only if UI work

# 2. Extract v0.11.85 archive
cd /home/claude
mkdir gather-songs && cd gather-songs
unzip /mnt/user-data/uploads/gather-songs-v0_11_85.zip

# 3. Install + verify baseline
npm install
npx tsc --noEmit       # should be 0 errors
npm test               # should be 198 pass / 16 skip / 0 fail

# 4. Read Convention #23 in full
view docs/conventions/documentation.md

# 5. Ask operator what to work on
```

---

## §6 — Release checklist (Convention #23 — every release runs this)

Before declaring v0.11.86 done, execute the 10-item mandatory
checklist. Skipping items that legitimately don't apply is fine
(and NOT a violation); inventing work to fake compliance is a
violation.

**Item 1 — Per-release changelog entry**:
- [ ] `docs/changelog/v0-11-86.md` NEW with full release entry.
- [ ] `docs/changelog/INDEX.md` — new top row.
- [ ] `CHANGELOG.md` (root) — Current version + Latest release
      pointer (rotate the previous latest to "Prior release").
- [ ] `.ai-context.md` (root) — Current Version line + Last
      Updated timestamp.

**Item 2 — Operational state files** (touch only if the release
affects them):
- [ ] `docs/operational/deferred-work.md` — close done items, add
      new deferrals.
- [ ] `docs/operational/open-issues.md` — close resolved, add new
      blockers.
- [ ] `docs/operational/component-map.md` — if `src/` structure
      changed.
- [ ] `docs/operational/permission-model.md` — if RLS / auth
      changed.
- [ ] `docs/operational/storage-buckets*.md` — if bucket policies
      changed.

**Item 3 — Conventions** (only if new patterns emerged):
- [ ] New `## N.` section in the right topical file under
      `docs/conventions/`.
- [ ] Row in `docs/conventions/INDEX.md` (BOTH by-number AND
      by-topic).
- [ ] Referenced by number in the changelog entry.

**Item 4 — Root-cause log** (only if a bug was documented):
- [ ] New H2 (`## §0.11.NN-X — <summary>`) at TOP of
      `docs/root-cause-log/entries.md`.
- [ ] Row at TOP of `docs/root-cause-log/INDEX.md` Quick-Reference
      table.
- [ ] Tag referenced in changelog entry.

**Item 5 — Split any file that grew too large**:
- [ ] No new source files over 500 lines.
- [ ] `AuthModal.tsx` is 698 lines as of v0.11.85. If your v0.11.86
      change touches it non-trivially, extract at least one
      sub-component in the same diff (natural extraction:
      `ConfirmationPendingRecovery`).
- [ ] No doc file over ~150 KB / 1500 lines without a split plan.
- [ ] Active-window rotation done if applicable (Quick Index rows,
      etc.).

**Item 6 — Version bump**:
- [ ] `package.json` → new version.
- [ ] Root `.ai-context.md` → Current Version + Last Updated.
- [ ] Root `CHANGELOG.md` → Current version + Latest release.
- [ ] Root `README.md` → version banner (near line 3) + latest
      release pointer.
- [ ] DELETE previous `INSTALL_GUIDE_v0.11.NN.md`.
- [ ] CREATE new `INSTALL_GUIDE_v0.11.NN.md` (Hebrew + English).
- [ ] DELETE previous `CONTINUATION_PROMPT_v0.11.NN.md` (this one).
- [ ] CREATE new `CONTINUATION_PROMPT_v0.11.NN.md` for the version
      AFTER this release.

**Item 7 — Audit greps + tests**:
```bash
npx tsc --noEmit                                                     # 0 errors
npm test                                                             # ≥ 198 pass, 0 failed
grep -rn 'useRef<[^>]*>()' src/ --include='*.tsx' --include='*.ts'   # 0
grep -rn 'useState(() =>' src/ --include='*.tsx' --include='*.ts'    # 0
grep -rn 'console\.log' src/ --include='*.tsx' --include='*.ts'      # 0
grep -rn 'dangerouslySetInnerHTML=' src/ --include='*.tsx'           # 1 (JsonLd.tsx:86)
```

Baseline now 198 passing (was 190 before v0.11.85). If your
release touches i18n keys, expect that number to fluctuate as the
CSV-contract tests grow.

**Item 8 — Cross-file version consistency**:
```bash
grep -h "0\.11\.NN" package.json README.md .ai-context.md CHANGELOG.md
# every root file shows the new version
```

**Item 9 — Doc link integrity**:
```python
import re
from pathlib import Path
base = Path('docs')
broken = 0
for md in base.rglob('*.md'):
    for m in re.finditer(r'\]\((\.?\.?/[\w/-]+\.md)', md.read_text()):
        target = (md.parent / m.group(1)).resolve()
        if not target.exists():
            print(f'BROKEN: {md} → {m.group(1)}')
            broken += 1
print(f'{broken} broken')
# 0 broken required
```

**Item 10 — Archive packaging discipline**:
- [ ] Include hidden files: `.env.example`, `.env.local.example`,
      `.gitignore`, `.ai-context.md`, `.claudeignore`,
      `instrumentation-client.ts`.
- [ ] Exclude: `node_modules/`, `.next/`, `.open-next/`,
      `.wrangler/`, `tsconfig.tsbuildinfo`.
- [ ] Verify `docs/` tree in archive with all subfolders.
- [ ] Verify all files referenced in the new changelog entry
      exist in the archive.

---

## §7 — The brief-handoff reminder

Read this last:

- v0.11.85 required real operational work by the operator (Resend
  account, Cloudflare DNS records, Supabase SMTP config). If they
  report "the resend button doesn't work" or "emails still don't
  arrive" as a bug in v0.11.86 territory, the FIRST question is
  "did you finish INSTALL_GUIDE_v0.11.85.md?" — not "let me
  investigate the code". §0.11.85-A documents the diagnosis
  pattern.
- **Do not** put new content into the root files (`.ai-context.md`,
  `CHANGELOG.md`, `README.md`) — they're slim redirectors from
  v0.11.82 onwards.
- **Do not** delete anything from archives under
  `docs/changelog/archived/` — Convention #22.
- **The 10-item checklist in §6 is mandatory** — Convention #23.
  Skip only items that legitimately don't apply.
- For secondary brief candidates, present 2-3, note recommendation,
  wait for operator's pick. Do NOT autonomously pick.

End of CONTINUATION_PROMPT_v0.11.86.md.
````
