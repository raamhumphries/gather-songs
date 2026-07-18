# Documentation Discipline Conventions

> This file holds the two documentation-lifecycle conventions —
> **#22** (from v0.11.82) formalises how large doc files are handled
> (split, not shortened); **#23** (from v0.11.83) formalises the
> per-release maintenance checklist that keeps the split structure
> from silently rotting. Read both before deleting, trimming, or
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
- Delete previous `INSTALL_GUIDE_v0.11.NN.md`; create new one
  (Hebrew + English sections).
- Delete previous `CONTINUATION_PROMPT_v0.11.NN.md`; create new
  one for the version AFTER this release (so the NEXT session has
  its own prompt ready).

**7. Audit before packaging**:
```bash
npx tsc --noEmit                                # 0 errors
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

**9. Doc link integrity** — every internal Markdown link inside
`docs/` must resolve to an existing file. Script:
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
