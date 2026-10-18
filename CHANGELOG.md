# CHANGELOG — Gather Songs

> **Current version**: 0.11.87 (2026-10-18)
> **Project**: gather-songs.com

---

## 📍 The full changelog now lives under `docs/changelog/`

This file is a slim redirector. During v0.11.82's docs
reorganization (per **Convention #22** — history is split, not
shortened), the previously monolithic ~255 KB `CHANGELOG.md` was
split into one file per release. Nothing was deleted; everything
moved to a searchable location. Convention #23 (added v0.11.83)
codifies the per-release maintenance checklist that keeps the
split structure fresh — every future release entry lands under
`docs/changelog/` per that rule.

### 🎯 Where to find what

- **[`docs/changelog/INDEX.md`](./docs/changelog/INDEX.md)** — the
  master index. One-liner per release with date + title + link.
- **[`docs/changelog/v0-11-NN.md`](./docs/changelog/)** — one file
  per active release (0.11.60 → 0.11.87). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.87 — Site-wide search + landing hover-reveal test](./docs/changelog/v0-11-87.md)** —
A search button in the Navbar (desktop and mobile) opens a dialog
with instant results for songs (by title) and creators (by name or
username); Enter goes to the new `/search?q=` page, which also works
without JavaScript. The home page's JSON-LD now declares a
`SearchAction`. No migration — two parallel queries on columns that
are already public, with the search term sanitised before it reaches
PostgREST's `.or()` syntax. Also closes C-2 (landing hover-reveal
contract test). No operator action required. Tests: 272 pass /
16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.86 — Claude-only release: status board + `safeUrlForCss` hardening + AuthModal split + React render tests](./docs/changelog/v0-11-86.md)** —
New one-screen status board (`docs/operational/status-board.md`):
what's done, what Claude can do next alone, what waits on the
operator — every item tagged by who acts (Convention #24), with
permanent operator guides under `docs/operator-tasks/`. Code:
`safeUrlForCss()` now rejects `//host` and `/\host`; the
confirmation-pending recovery UI moved out of AuthModal into
`ConfirmationPendingRecovery.tsx` (698 → 621 lines); first React
render tests via `@testing-library/react`. No operator action
required. Tests: 209 pass / 16 skipped / 0 fail.

For every other release, see
[`docs/changelog/INDEX.md`](./docs/changelog/INDEX.md).

---

## Adding a new release entry

The workflow (formalised as Convention #23):

1. Create `docs/changelog/v0-11-NN.md` with the full release entry
   (same shape as the pre-reorg CHANGELOG entries).
2. Add a row at the top of the "Active release entries" table in
   [`docs/changelog/INDEX.md`](./docs/changelog/INDEX.md).
3. Update THIS file — bump the `Current version` line at the top,
   and update the "Latest release" pointer to the new file.
4. Update `.ai-context.md` at the repo root (the redirector) — its
   `Current Version` line.
5. Update `docs/operational/deferred-work.md` to close any items
   the release addressed and add newly-deferred ones.
6. Per **Convention #22** ([details](./docs/conventions/documentation.md)):
   this file, `docs/changelog/INDEX.md`, and every per-version file
   are content-immutable once written. Corrections go in newer
   entries that reference the original, never as edits in place.
7. Per **Convention #23** ([details](./docs/conventions/documentation.md)):
   the full 10-item release checklist covers the workflow above +
   audit + link integrity + archive discipline. Follow it every
   release.
