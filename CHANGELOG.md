# CHANGELOG — Gather Songs

> **Current version**: 0.11.140 (2026-11-23)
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
  per active release (0.11.60 → 0.11.140). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.140 — MIX-1: /songs in a different order on every visit](./docs/changelog/v0-11-140.md)** —
With no search or filter, each visit gets its own mixed order (a seed in `?mix=` picks a starting point in
the random UUID order and wraps around): the same order while paging, filtering, going Back or refreshing —
no song twice, none skipped — and a new one next visit. A "mixed / newest first" switch beside the count.
No SQL. A toggle bug caught in the browser check (§0.11.140-A). Tests: 1355 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.139 — QA-1: lint runs again (0 errors)](./docs/changelog/v0-11-139.md)** —
No lint had run since Next.js 16 (`next lint` removed, no flat config, §0.11.139-A). Now `npm run lint` =
`eslint .` with the Next 16 config: 54 errors → 0. Components declared inside components, `any` in catch
blocks and the clock read during render fixed; deliberate patterns kept as documented warnings; the map
untouched (#27). Convention #28. Tests: 1340 pass / 16 skipped / 0 fail.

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
