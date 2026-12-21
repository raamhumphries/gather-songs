# 📦 Archived handoff and install guides

Every release writes two files at the repository root — a
`CONTINUATION_PROMPT_v0.11.NN.md` (the handoff to the next AI session) and an
`INSTALL_GUIDE_v0.11.NN.md` (what the operator has to do) — and until
v0.11.152 Convention #23 step 6 **deleted the previous pair** when it created
the next one.

That was the right call for the root: two current files, not two hundred. But
every past changelog entry ends with a footer linking to *its own* pair, so
those footers pointed at files that no longer existed — **55 dead links**
across 45 entries, which Convention #23 step 9 reported at every release and
nobody could fix without either editing history or losing the targets.

**This folder is the fix** (option 2 of the plan in
[`deferred-work.md`](../../operational/deferred-work.md)): the guides that
changelog entries actually link to are kept here instead of being lost.
History is split, not shortened — Convention #22.

## What is here, and why these ones

Only the files a link points at. The repository's history holds 104 such
guides; copying all of them in would add a megabyte of text that every future
session has to scroll past, to fix links that nobody follows. These ten are
the ones that were actually reachable and broken; the rest arrived on rotation,
one per release, and are linked by nothing:

| File | Linked from |
|---|---|
| [`CONTINUATION_PROMPT_v0.11.141.md`](./CONTINUATION_PROMPT_v0.11.141.md) | 43 links in 42 entries (`v0-11-94.md` links it twice) — a sweep at some point rewrote 29 footers to all point here |
| [`INSTALL_GUIDE_v0.11.140.md`](./INSTALL_GUIDE_v0.11.140.md) | 5 entries |
| [`INSTALL_GUIDE_v0.11.85.md`](./INSTALL_GUIDE_v0.11.85.md) | 2 links in 1 entry |
| [`CONTINUATION_PROMPT_v0.11.146.md`](./CONTINUATION_PROMPT_v0.11.146.md) | 1 entry |
| [`INSTALL_GUIDE_v0.11.135.md`](./INSTALL_GUIDE_v0.11.135.md) | 1 entry |
| [`INSTALL_GUIDE_v0.11.136.md`](./INSTALL_GUIDE_v0.11.136.md) | 1 entry |
| [`INSTALL_GUIDE_v0.11.145.md`](./INSTALL_GUIDE_v0.11.145.md) | 1 entry |
| [`INSTALL_GUIDE_v0.11.86.md`](./INSTALL_GUIDE_v0.11.86.md) | 1 entry |
| [`CONTINUATION_PROMPT_v0.11.136.md`](./CONTINUATION_PROMPT_v0.11.136.md) | from `INSTALL_GUIDE_v0.11.135.md` here |
| [`CONTINUATION_PROMPT_v0.11.137.md`](./CONTINUATION_PROMPT_v0.11.137.md) | from `INSTALL_GUIDE_v0.11.136.md` here |
| [`INSTALL_GUIDE_v0.11.151.md`](./INSTALL_GUIDE_v0.11.151.md) | **nothing** — parked here by v0.11.152's rotation, the first under the new step 6 |
| [`INSTALL_GUIDE_v0.11.152.md`](./INSTALL_GUIDE_v0.11.152.md) | **nothing** — parked by v0.11.153's rotation |
| [`INSTALL_GUIDE_v0.11.153.md`](./INSTALL_GUIDE_v0.11.153.md) | **nothing** — parked by v0.11.154's rotation |

Guides parked on rotation carry **no banner**: they moved from the root with
nothing changed. Only the ten recovered from deleting commits were edited at
all, and each of those says so at its top.

**Fourteen files now — ten recovered plus one per release since — and two of
them are a trade-off worth naming.**
`CONTINUATION_PROMPT_v0.11.136` and `.137` (1,316 lines, ~91 KB between them)
are here for one reason: so that footers *inside two other archived files*
resolve. No changelog reader reaches them. They were kept so the folder is
consistent within itself rather than half-broken, but they are the weakest
part of the ten-not-104 argument, and a future tidy may reasonably drop them
and let those two footers point at git history instead.

Each of the first ten was recovered from the commit that deleted it
(`git show <commit>^:<path>`), so the text is what that release shipped.

## What was changed in them, and what was not

**The text is unchanged.** Two things were added or adjusted in the ten
recovered files, and each says so in a banner at its top. (The eleventh,
`INSTALL_GUIDE_v0.11.151.md`, moved straight from the root with nothing
changed at all, so it has no banner.)

1. The banner itself — the breadcrumb Convention #22 asks for when content
   moves.
2. **Relative link paths only.** These files were written at the repository
   root, so they contain links like `./docs/operator-tasks/OT-19…`. From two
   levels down that path resolves to nothing, so each was rewritten to point
   at the same file from here. The target never changed — only the route to
   it.

## Keeping it that way

Convention #23 step 6 now says: **`git mv` the old install guide here** instead
of deleting it. The continuation prompt is *renamed in place* at the root —
it is rewritten into the next version's, so there is no previous one to keep —
and a prompt is archived here only when a changelog entry links to it. One
small move per release, and the link check stays at zero.

**The check is real now.** `src/test/doc-links.test.ts` walks every tracked
`.md` under `docs/`, `specs/` and the root and fails on an unresolvable
relative link, case-sensitively against git's index. It runs in `npm test`,
which runs on every Pull Request.

## Finding one that is not here

Every guide ever written is still in the repository's history:

```bash
git log --all --diff-filter=D --format='%H %cs' -- INSTALL_GUIDE_v0.11.NN.md
git show <commit>^:INSTALL_GUIDE_v0.11.NN.md
```
