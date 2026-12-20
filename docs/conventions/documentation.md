# Documentation Discipline Conventions

> This file holds the three documentation-lifecycle conventions —
> **#22** (from v0.11.82) formalises how large doc files are handled
> (split, not shortened); **#23** (from v0.11.83) formalises the
> per-release maintenance checklist that keeps the split structure
> from silently rotting; **#24** (from v0.11.86) formalises the
> status board and the "Claude-only work first, operator work
> deferred" rule. Read all three before deleting, trimming, or
> restructuring any doc file.

---

## 22. History is split, not shortened (v0.11.82)

**The rule.** When a documentation file (`CHANGELOG.md`,
`.ai-context.md`, `README.md`, any per-release `INSTALL_GUIDE`, or a
per-convention topic file) grows too large to be pleasant to work
with, it MUST be split into topic-focused or per-version pieces. It
MUST NOT be shortened by deleting historical content.

### Why the rule exists

Two distinct forces created it:

1. **AI session context budget.** Every AI session that opens the
   project loads the top-of-file docs. When a single file grows past
   ~150 KB, it starts crowding out the actual task context. The
   naive response is to trim — delete older release entries, collapse
   old root-cause notes, etc. That destroys history that is expensive
   to reconstruct. The correct response is to split by topic + provide
   a navigable index, so a session only pays the token cost for the
   file it actually needs.

2. **Human forgetting.** Six months from now, when a mysterious bug
   surfaces, the maintainer will want to `grep` for a symptom string
   across all past incidents. If historical root-cause entries were
   truncated for space, that `grep` returns nothing. If they were
   split into archive files at a known location, the `grep` finds
   them. Historical detail is expensive to reproduce and cheap to
   store; keep it.

### What "split, not shorten" looks like in practice

1. **Every file has ONE topic.** A file about the Permission Model
   doesn't also contain map features. A file about v0.11.81 doesn't
   also contain v0.11.79. This makes topic-based grep fast (the
   filename tells you whether it's relevant).

2. **When you split, add an index.** Every archive folder gets a
   `README.md` or `INDEX.md` explaining what's inside, in what order,
   with search hints. See `docs/changelog/archived/` and
   `docs/root-cause-log/INDEX.md` for examples.

3. **When you split, add a redirect breadcrumb.** The active file
   that used to hold the moved content adds a one-line note pointing
   to the new location, so a session opening the active file can
   follow the pointer. See `.ai-context.md` (root) after v0.11.82 —
   it's a slim redirector to `docs/INDEX.md`.

4. **Names stay stable.** When a release-numbered file moves to an
   archive folder, its version number stays in the filename
   (`v0-11-25.md`, not `oldest-1.md`). This makes cross-references
   from other files still work after the move.

5. **Content is byte-identical after a split.** A split is a text
   move, not an edit. Later revisions to the moved content are fine,
   but the SPLIT ITSELF preserves every byte. The split-release
   changelog entry can then honestly say "content preserved
   verbatim; only file location changed".

### What this rule does NOT sanction

- **Not a hoarder rule.** Genuinely-wrong content (misdocumented
  behaviour, outdated setup instructions that would mislead) can and
  should be corrected. What can't be done is deleting historical
  content that was accurate at the time of writing just because it's
  no longer immediately relevant. Correct it with a "historical
  accuracy note" at the top and preserve the original text
  underneath.

- **Not a "never delete files" rule.** Files created for a one-off
  purpose (a codegen script that ran once, a scratch debugging
  script) can be deleted when their purpose is served. The rule
  concerns HISTORICAL documentation — release notes, root-cause
  entries, convention rationale, project decisions — not
  provisional artifacts.

- **Not a "keep everything at root" rule.** The whole point of
  splitting is that historical content moves OFF the root file into a
  navigable subdirectory. What must survive is the CONTENT, not the
  location.

### The split-release cycle

When a doc file grows too large, the release that handles it should:

1. Pick a split axis (topic, quarter, version range — whatever is
   most searchable for that file's shape).
2. Create the new subdirectory + INDEX for the archive location.
3. Move content into the new files (verbatim; no editing of moved
   text).
4. Slim the original active file to a redirector + a note pointing
   at the new location.
5. Update every cross-reference in other docs that pointed at the
   old location.
6. Write the release changelog entry documenting exactly what moved
   where.
7. Verify with `grep` that a search for the moved content still
   finds it in the new location.

v0.11.76 (docs archive split) and v0.11.82 (this reorganization)
both followed the pattern above. Future release cycles use them as
templates.

---

## 23. Per-release documentation maintenance discipline (v0.11.83)

**The rule.** Every release — regardless of whether the primary work
is code, docs, or infrastructure — MUST execute the maintenance
checklist below before the archive is packaged. This keeps the
topic-focused structure introduced in v0.11.82 from silently rotting
back into a monolith over time.

> _Added in v0.11.83 by operator request:_
> _"אתה יכול לכתוב בחוקי הפרויקט לעשות בכל גרסה את הסדר כמו שעשיתה_
> _עכשיו?"_
>
> Loose translation: "Can you write into the project rules to do the
> ordering in every version like you did now?"

The "sort/organize like you did now" refers to v0.11.82's session,
which produced the split structure, updated indexes, refreshed
state files, closed a pre-existing changelog gap, and audited
everything before packaging. Convention #23 codifies that behaviour
as mandatory for every future release cycle.

### Why the rule exists

The v0.11.82 restructure moved everything to topic-focused files
with per-topic INDEX navigators. That structure has TWO enemies:

1. **Silent drift** — new content added in the wrong place (e.g. a
   new convention pasted into `.ai-context.md` at the root instead
   of the right topical file under `docs/conventions/`) eventually
   makes the root files big again.

2. **Index staleness** — the per-topic INDEX files
   (`docs/changelog/INDEX.md`, `docs/conventions/INDEX.md`,
   `docs/root-cause-log/INDEX.md`) only work as navigators if they
   stay in sync with their sibling per-topic files. A new
   convention #24 added without an INDEX row is invisible to a
   greppy search that starts at the INDEX.

Both drift and staleness are cheap to prevent per-release, and
expensive to fix after N releases of neglect. The checklist below
is the prevention.

### The mandatory per-release checklist

Every release, in this order:

**1. Per-release changelog entry.**
- Create `docs/changelog/v0-11-NN.md` with the full release notes
  (the same shape as `v0-11-82.md`).
- Add a row at the top of the "Active release entries" table in
  `docs/changelog/INDEX.md`.
- Update the "Current version" line + "Latest release" pointer in
  the root `CHANGELOG.md`.
- Update the "Current Version" line at the top of the root
  `.ai-context.md`.

**2. Refresh operational state files** (only those the release
touched — skipping items that legitimately don't apply is fine and
NOT a checklist violation):
- `docs/operational/deferred-work.md` — close items done in this
  release; add items newly deferred.
- `docs/operational/open-issues.md` — add new blockers if any
  surfaced; close resolved ones.
- `docs/operational/component-map.md` — update if `src/` folder
  structure changed.
- `docs/operational/permission-model.md` — update if RLS or auth
  flow changed.
- `docs/operational/storage-buckets.md` +
  `storage-buckets-current.md` — update if bucket policies changed.

**3. Add new conventions if new patterns emerged**:
- Pick the right topical file under `docs/conventions/` (or create a
  new topical file for a genuinely new area).
- Add a `## N. Title` section with WHY / WHAT / check.
- Add a row to `docs/conventions/INDEX.md` in BOTH tables (by-number
  chronological AND by-topic).
- Reference the number in the release's changelog entry.

**4. Add root-cause entries if a documented bug was surfaced**:
- Add a new H2 (`## §0.11.NN-X — <summary>`) at the TOP of
  `docs/root-cause-log/entries.md` (newest first).
- Add a row at the top of the "Quick-reference table" in
  `docs/root-cause-log/INDEX.md`.
- Reference the tag in the release's changelog entry.

**5. Split any file that grew too large** (per Convention #22):
- Source files: no new files over 500 lines.
- Doc files: if any file crossed a rough ~150 KB / 1500-line
  threshold, split it into topic pieces DURING THIS RELEASE rather
  than deferring.
- Active-window rotation: if a "recent" table (Quick Index in
  changelog INDEX, active-conventions table, etc.) has grown past
  its cap (typically 10-15 rows), move the oldest to the
  appropriate archive file.

**6. Version bump discipline** (spans multiple files — verify each):
- `package.json` → new version.
- Root `.ai-context.md` → Current Version line + Last Updated line.
- Root `CHANGELOG.md` → Current version banner + Latest release
  pointer.
- Root `README.md` → version banner line (near line 3).
- **`git mv` the previous `INSTALL_GUIDE_v0.11.NN.md` to
  `docs/changelog/handoffs/`** (NOT delete — v0.11.152); create the
  new one at the root (Hebrew + English sections).
- **Rename the `CONTINUATION_PROMPT_v0.11.NN.md` in place** at the
  root — it is rewritten into the next version's prompt, so there is
  no "previous one" to keep. Archive a prompt **only when a changelog
  entry links to it** (`git mv` it then, and add an INDEX row).
- **Why the install guide moves and the prompt does not.** Every past
  changelog entry's footer links to its own pair, so deleting the
  guides produced 55 dead links across 45 entries (v0.11.152 repaired
  them). Install guides are small and linked; prompts are 45–65 KB
  each and the recent ones are linked by nothing — archiving every
  one would add ~50 KB a release that no reader reaches, which is the
  cost [`handoffs/INDEX.md`](../changelog/handoffs/INDEX.md) argues
  against. History is split, not shortened (#22), and git history
  still holds every prompt ever written.

**7. Audit before packaging**:
```bash
npx tsc --noEmit                                # 0 errors
npm run lint                                    # 0 errors (Convention #28, v0.11.139)
npm test                                        # ≥ baseline pass, 0 failed
grep -rn 'useRef<[^>]*>()' src/ --include='*.tsx' --include='*.ts'  # 0
grep -rn 'useState(() =>' src/ --include='*.tsx' --include='*.ts'   # 0
grep -rn 'console\.log' src/ --include='*.tsx' --include='*.ts'     # 0
grep -rn 'dangerouslySetInnerHTML=' src/ --include='*.tsx'          # 1 (JsonLd.tsx:86)
```

**8. Cross-file version consistency check**:
```bash
grep -h "0\.11\.NN" package.json README.md .ai-context.md CHANGELOG.md
# every root file should show the new version
```

**9. Doc link integrity** — every relative Markdown link in `docs/`,
`specs/` and the root files must resolve to a tracked file.

**This is `src/test/doc-links.test.ts` (v0.11.152), so `npm test` and
QA-2's Pull Request check both run it.** Nothing to run by hand.

> **Why it is a test now.** The snippet below lived here from v0.11.83
> and never worked: `[\w/-]` excludes `.`, so
> `../../CONTINUATION_PROMPT_v0.11.141.md` — the exact shape of the 55
> links v0.11.152 repaired — never matched it. Run on the tree that had
> all 55 broken, it printed nothing and was quoted as proof the docs were
> clean. A check that cannot fail is worse than no check. Kept here only
> as the record of what was wrong with it:
```python
import re
from pathlib import Path
base = Path('docs')
for md in base.rglob('*.md'):
    for m in re.finditer(r'\]\((\.?\.?/[\w/-]+\.md)', md.read_text()):
        target = (md.parent / m.group(1)).resolve()
        if not target.exists():
            print(f'BROKEN: {md} → {m.group(1)}')
```
Zero output = zero broken links.

**10. Archive packaging discipline**:
- Include hidden files: `.env.example`, `.env.local.example`,
  `.gitignore`, `.ai-context.md`, `.claudeignore`,
  `instrumentation-client.ts`.
- Exclude: `node_modules/`, `.next/`, `.open-next/`, `.wrangler/`,
  `tsconfig.tsbuildinfo`.
- Verify `docs/` tree present with all subfolders + per-topic INDEX
  files.
- Verify all files referenced in the new changelog entry actually
  exist in the archive.

### When this rule does NOT apply

Emergency hotfixes cut under time pressure MAY skip items 2-4
(state file refreshes) if the release genuinely doesn't touch them
— items 1, 6, 7, 8, 9, 10 remain mandatory. The next non-emergency
release then catches up on any skipped items.

"I forgot" is not a valid skip. The checklist lives in the
CONTINUATION_PROMPT_v0.11.NN.md §6 (Release checklist) that every
session inherits from the previous — if you can't see it, that's a
signal that the previous release skipped item 6's
"CONTINUATION_PROMPT" step, and THAT should be fixed first.

### The self-demonstration

v0.11.83 itself is a code-zero release that exercises Convention
#23. Its only work is adding this convention, and yet it goes
through the FULL checklist: new changelog entry + INDEX row + root
redirector updates + INSTALL_GUIDE + CONTINUATION_PROMPT + audit
greps + link integrity + archive discipline. Look at the
`v0-11-83.md` changelog entry to see the pattern executed on a
minimal-content release.

### What this rule does NOT sanction

- **Not "add unnecessary work"**. The checklist has 10 items but
  most releases touch only 3-5 of them. Skipping items that don't
  apply is not a violation — inventing work to fake compliance is.

- **Not "always add a new convention"**. Most releases don't
  discover new patterns. Convention #23 says "add IF new patterns
  emerged". If they didn't, don't invent one.

- **Not "always add a root-cause entry"**. Most releases don't
  document new bugs. Root-cause entries are for documented
  incidents with reproducers, not for every minor fix.

---

## 24. Status board + ownership tags: Claude-only work first, operator work deferred (v0.11.86)

**The rule.** Every open work item carries a **who-acts tag**, and the
one-screen [`docs/operational/status-board.md`](../operational/status-board.md)
always answers three questions: what is done, what Claude can do next
on its own, and what waits on the operator.

> _Added in v0.11.86 by operator request:_
> _"אתה יכול לדחות את כל מה שאני צריך לעשות לגרסאות מאוחרות יותר?_
> _[…] אני רוצה שנעבוד עכשיו על דברים שאתה יכול לעשות לבד ומה שצריך_
> _ממני ידחה לגרסאות מאוחרות יותר. שהכל יהיה מתועד ומסודר כך שתמיד_
> _נדע מה עשינו, מה עוד לא עשינו ומה נשאר לעשות"_
>
> Loose translation: "Can you defer everything I need to do to later
> versions? I want us to work now on things you can do alone, and
> what needs me deferred to later versions — all documented and
> organised so we always know what we did, what we haven't done yet,
> and what is left."

### The tags

| Tag | Meaning | ID prefix on the board |
|---|---|---|
| 🤖 | Claude can do it alone — code, tests, docs. No dashboard, no SQL to run, no new account. | `C-` |
| 👤 | Operator action — Supabase / Cloudflare / Google / Resend dashboards, running SQL, creating accounts, secrets. | `OT-` |
| 🔗 | Claude writes the code, but it only works live after an operator task (typically a migration). | `F-` |
| ❓ | Operator decision only — a "yes", no work (e.g. merge to `main` = deploy). | `D-` |

### What it requires every release

1. **Pick work from 🤖 only**, unless the operator explicitly asks for
   a 👤/🔗 item. Do not propose operator steps as part of a release's
   critical path; if a 🤖 item turns out to need the operator, stop,
   re-tag it 🔗, and pick another.
2. **Status board** — move finished items to ✅, add new items to the
   right table by tag, bump the "עודכן לאחרונה" line. This is part of
   Convention #23 item 2.
3. **Every 👤 task gets a permanent guide** in `docs/operator-tasks/`
   named `OT-N-<slug>.md` (Hebrew first, English after, a status line
   at the top). Install guides rotate every release (Convention #23
   item 6) and would otherwise take unfinished operator steps with
   them — that is how the Google OAuth steps from
   `INSTALL_GUIDE_v0.11.35.md` were lost before v0.11.86 restored
   them as OT-2.
4. **`INSTALL_GUIDE_v0.11.NN.md` lists only what the release itself
   needs.** For a 🤖-only release that is "nothing to do" (plus, at
   most, `git pull` / `npm install` for a local checkout). Pending
   👤 tasks are referenced by ID, never re-required.
5. **When the operator reports a 👤 task done** — move it to ✅, close
   the matching `open-issues.md` entry, and re-tag dependent 🔗 items
   as 🤖.

### The check

```bash
# Every open deferred-work item has a who-acts line
grep '^### ' docs/operational/deferred-work.md | grep -vc '✅'   # open items
grep -c '^\*\*Who acts\*\*' docs/operational/deferred-work.md   # must be ≥ open items
# Every OT-N on the board has a guide file
grep -o 'OT-[0-9]*' docs/operational/status-board.md | sort -u
ls docs/operator-tasks/
```

### What this rule does NOT sanction

- **Not "never do operator work"** — the operator can pull any 👤 or
  🔗 item forward at any time by asking for it.
- **Not "hide blockers"** — a 👤 item that blocks users (e.g. OT-1:
  email signups receive no email) stays visible at the top of the
  👤 table with its consequence spelled out.

---

## 30. An operator task's status is a CLAIM. Verify it against the data before you plan around it (v0.11.143)

**Why.** Statuses here are written once, by whoever wrote the task, and then
nobody re-reads them against reality. Two were wrong at the same time, and
both were found only because the operator pushed back:

- **OT-1 (email delivery).** `permission-model.md` said "status: not yet
  confirmed done" and the status board listed it ⏸️. On the strength of
  that line a session told the operator "new members can't reach Tier 2 at
  all" — a false and alarming claim about their live product. The data said
  otherwise: 4 accounts confirmed by clicking a real link, longest gap 26.9 s,
  0 auto-confirmed. It had been working for who knows how long.
- **OT-2 (Google sign-in).** Written in v0.11.35, still claiming "today this
  works only for the account that created the Google Cloud project".
  `auth.identities` showed **google = 7**.

A stale ⏸️ is not harmless. It makes a session plan work that is already
done, skip work that is not, and tell the operator things about their own
product that are untrue.

**What.** Before you rely on an operator task's status — above all before
you tell the operator anything that depends on it, or sequence work around
it — check the state it describes:

- A migration: look for the object it creates. Helpers live in
  `docs/operator-tasks/`: `which-migrations-ran.sql`,
  `verify-baseline-m001-m018.sql`.
- Email / auth: `auth.users`, `auth.identities`
  (`docs/operator-tasks/where-are-we.sql`).
- Anything outside the database (a dashboard toggle, a published consent
  screen, a WAF rule): say plainly that the database cannot answer it, mark
  it ❓ rather than ✅ or ⏸️, and name the one screen to look at.

When a status turns out wrong, fix it **in every place it is written** —
the task file, the status board, and any prose that repeats it — and record
the evidence and its date next to the new status, so the next reader can
tell a verified status from an asserted one. Say explicitly, where the old
claim lived, not to re-assert it without re-running the check.

**Check.** A status that says ✅ or ⏸️ with no date and no evidence beside
it has not been verified. Treat it as unknown.

## 33. Squash-merge: one commit on `main` per release — on purpose (v0.11.149)

**Why.** The operator's decision, confirmed 2026-12-18 after checking it:
working with an AI agent produces many small commits on a branch — a first
pass, test fixes, a reviewer's findings, doc touch-ups, a renumbering when a
parallel session took the version. Counted on GitHub: PRs #15–#86 had **179
commits across 53 merged PRs** — 3.4 on average, 28 PRs with more than one,
up to 20 in a single PR (#62). Squash keeps `main` to **one commit per PR**,
and here that commit is three things at once:
- **one release** — its subject is `v0.11.NNN — <item>: <summary> (#NN)`, so
  `git log --oneline` on `main` reads as the list of versions;
- **one deploy** — merging to `main` is what publishes (Workers Builds), so
  every commit on `main` is a state the live site was in;
- **one unit to undo** — a whole release reverts with one `git revert`, and
  `git bisect` lands on releases, not on half-finished intermediate commits.

The branch's step-by-step history is not lost: it stays in the Pull Request
on GitHub, with the review and the checks.

**The cost, accepted.** `git log --graph` shows a straight line, not a branch
per change (which a course using `git merge --no-ff` expects to see). The PR
list is that record. PRs #2–#14 (October 2026) used merge commits from one
reused branch; from #15 every release is its own branch and a squash.

**What.**
- Merge with `merge_method: squash` (or `gh pr merge --squash`) and the
  release subject with the PR number. Never a merge commit, never a rebase
  merge onto `main`.
- Commit on the branch as often as useful — nothing about the branch's
  commits needs tidying first.
- Docs-only PRs follow the same rule with a `docs: …` subject.

**Check.** `git log --first-parent --merges main` after #14 prints nothing.

