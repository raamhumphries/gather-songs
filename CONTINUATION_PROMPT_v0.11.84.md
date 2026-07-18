````
# CONTINUATION PROMPT — gather-songs v0.11.84

> **Continuation from**: v0.11.83 (Convention #23 added —
> per-release documentation maintenance discipline; code-zero).
>
> **Project**: gather-songs.com — Hebrew-first Israeli music
> platform. Next.js 15 (App Router) + Supabase + Cloudflare Workers
> via OpenNext. Hebrew UI at un-prefixed paths; English at `/en/...`
> via middleware-rewrite.
>
> **Operator preferences carried forward** (unchanged from v0.11.83):
> - Explicit step-by-step Hebrew instructions for manual ops
>   ("אני לא יודע לעשות דברים לבד").
> - Conceptual explanations in plain Hebrew before technical
>   choices.
> - Prefers focused single-primary-brief releases when possible.

---

## §1 — First things to read (before answering the operator)

The v0.11.82 release restructured all documentation. v0.11.83
added Convention #23. Start here:

1. **`.ai-context.md`** at the repo root — slim ~90-line redirector.
2. **`docs/INDEX.md`** — master "when to read what" navigator.
3. **`docs/operational/open-issues.md`** — what's blocked.
4. **`docs/operational/deferred-work.md`** — what's queued.
5. **`docs/changelog/INDEX.md`** — one-line-per-release table.
6. **`docs/conventions/documentation.md`** — Convention #22 (split
   not shorten) + Convention #23 (per-release maintenance
   checklist). Read #23 in full before cutting the next release.

---

## §2 — Where v0.11.83 left things

- **`package.json`** at version `0.11.83`. No dep changes vs
  v0.11.82.
- **All code paths byte-identical to v0.11.82** which was
  byte-identical to v0.11.81. No files under `src/` or `db/` have
  been touched since v0.11.81's profile OG images.
- **Convention #23 in force** — every future release runs the
  10-item checklist (see `docs/conventions/documentation.md`).
- **Convention count**: 23 (up from 22).
- **Test suite**: 162 pass / 16 skip / 0 fail.
- **Cloudflare Workers handler**: 1.76 MiB gzipped.

---

## §3 — Deferred Work backlog (operator picks 1-2)

Full list lives in `docs/operational/deferred-work.md`. Summary:

1. **🆕 Landing page redesign for new users** (operator-requested
   in v0.11.81; still not done). Estimated 6-10 hours.
2. **🛡️ `safeUrlForCss()` hardening** — reject `//host` URLs.
   Trivial — 30 minutes.
3. **🎤 LRC karaoke** — DB migration m019 + parser + Listening
   Mode integration. 5-8 hours.
4. **🔍 Site-wide search bar** — Navbar UI + Supabase RPC/view.
   6-10 hours.
5. **🧪 Un-skipping 16 stub tests** — needs `gather-songs-test`
   Supabase project. 2-3 hours once provisioned.
6. **⭐ Profile review system phase 2** — 4-6 hours.

**Recommendation for how to open**: present these six items in
Hebrew and ask the operator to pick 1-2 for v0.11.84. Do NOT
autonomously pick. If the operator picks item 1, be ready to ask
clarifying questions about hero copy tone, map interactivity, and
whether "Latest Songs" should stay on `/`.

---

## §4 — Hard constraints (unchanged from v0.11.83)

1. **Hebrew RTL primary, English LTR secondary.**
2. **No new source files over 500 lines.**
3. **Behaviour-preserving changes** for previously-refactored
   components (CreatorMap, ListeningMode). Test canaries must stay
   green. Total ≥162 pass.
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
    maintenance checklist (see §6 below).

---

## §5 — How to start

```bash
# 1. Read the skill manifests (if you're an AI)
view /mnt/skills/public/file-reading/SKILL.md
view /mnt/skills/public/frontend-design/SKILL.md   # only if UI work

# 2. Extract v0.11.83 archive
cd /home/claude
mkdir gather-songs && cd gather-songs
unzip /mnt/user-data/uploads/gather-songs-v0_11_83.zip

# 3. Install + verify baseline
npm install
npx tsc --noEmit       # should be 0 errors
npm test               # should be 162 pass / 16 skip / 0 fail

# 4. Read Convention #23 in full
view docs/conventions/documentation.md

# 5. Ask operator what to work on
```

---

## §6 — Release checklist (Convention #23 — every release runs this)

Before declaring v0.11.84 done, execute the 10-item mandatory
checklist. Skipping items that legitimately don't apply is fine
(and NOT a violation); inventing work to fake compliance is a
violation.

**Item 1 — Per-release changelog entry**:
- [ ] `docs/changelog/v0-11-84.md` NEW with full release entry.
- [ ] `docs/changelog/INDEX.md` — new top row.
- [ ] `CHANGELOG.md` (root) — Current version + Latest release
      pointer.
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
- [ ] No doc file over ~150 KB / 1500 lines without a split plan.
- [ ] Active-window rotation done if applicable (Quick Index rows,
      etc.).

**Item 6 — Version bump**:
- [ ] `package.json` → new version.
- [ ] Root `.ai-context.md` → Current Version + Last Updated.
- [ ] Root `CHANGELOG.md` → Current version + Latest release.
- [ ] Root `README.md` → version banner (near line 3).
- [ ] DELETE previous `INSTALL_GUIDE_v0.11.NN.md`.
- [ ] CREATE new `INSTALL_GUIDE_v0.11.NN.md` (Hebrew + English).
- [ ] DELETE previous `CONTINUATION_PROMPT_v0.11.NN.md` (this one).
- [ ] CREATE new `CONTINUATION_PROMPT_v0.11.NN.md` for the version
      AFTER this release.

**Item 7 — Audit greps + tests**:
```bash
npx tsc --noEmit                                                     # 0 errors
npm test                                                             # ≥ baseline pass, 0 failed
grep -rn 'useRef<[^>]*>()' src/ --include='*.tsx' --include='*.ts'   # 0
grep -rn 'useState(() =>' src/ --include='*.tsx' --include='*.ts'    # 0
grep -rn 'console\.log' src/ --include='*.tsx' --include='*.ts'      # 0
grep -rn 'dangerouslySetInnerHTML=' src/ --include='*.tsx'           # 1 (JsonLd.tsx:86)
```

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

- v0.11.83 was a code-zero rule addition. Convention #23 codifies
  the maintenance-checklist pattern shown here in §6.
- **Do not** put new content into the root files (`.ai-context.md`,
  `CHANGELOG.md`, `README.md`) — they're slim redirectors from
  v0.11.82 onwards.
- **Do not** delete anything from archives under
  `docs/changelog/archived/` — Convention #22.
- **The 10-item checklist in §6 is mandatory** — Convention #23.
  Skip only items that legitimately don't apply.
- The operator has an outstanding request for a **landing page
  redesign** (v0.11.81). Strong candidate for v0.11.84 primary.
- For secondary brief candidates, present 2-3, note recommendation,
  wait for operator's pick. Do NOT autonomously pick.

End of CONTINUATION_PROMPT_v0.11.84.md.
````
