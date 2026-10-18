# CHANGELOG — Gather Songs

> **Current version**: 0.11.88 (2026-10-18)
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
  per active release (0.11.60 → 0.11.88). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.88 — Navbar split + search phase 2](./docs/changelog/v0-11-88.md)** —
`Navbar.tsx` split into `UserMenu` + `MobileNavMenu` (551 → 342
lines), guarded by a 12-test behaviour lock written before the split
and passing unchanged after it. Search now also matches song tags,
creator expertise and city, with a `#tag` chip explaining tag hits —
no migration (RLS verified first). Size audit logged 13 older files
over 500 lines; the two largest components are the next 🤖 items
(C-5, C-6). No operator action required. Tests: 291 pass / 16 skipped
/ 0 fail.

### 🆕 Prior release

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
