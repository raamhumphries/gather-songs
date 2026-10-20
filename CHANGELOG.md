# CHANGELOG — Gather Songs

> **Current version**: 0.11.108 (2026-10-20)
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
  per active release (0.11.60 → 0.11.108). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.108 — U-5 sweep of data pages](./docs/changelog/v0-11-108.md)** —
The song, profile, inbox and dashboard components were checked with long
sample data (Hebrew / English, phone / desktop, axe-core). Fixed: "@username"
showed as "username@" in the inbox header and on /net cards (§0.11.108-A),
now guarded by a static test. Reported fix: listening mode from a creator's
profile played everyone's songs — the profile now has its own listening mode
with only that creator's songs, and the song page's link goes there
(§0.11.108-B). Tests: 859 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.107 — U-5 sweep: /write on phones](./docs/changelog/v0-11-107.md)** —
A sweep of 12 public pages (Hebrew / English, phone / desktop, axe-core) found
one page to fix: `/write`. Its editor was ~100px wide on phones (now stacked),
and its draft list nested a button in a button with roles that hid the buttons
(now a proper list). Tests: 848 pass / 16 skipped / 0 fail.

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
