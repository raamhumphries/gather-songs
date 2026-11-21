# CHANGELOG — Gather Songs

> **Current version**: 0.11.132 (2026-11-21)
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
  per active release (0.11.60 → 0.11.132). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.132 — CV-1: every song without an image gets its own cover](./docs/changelog/v0-11-132.md)** —
Songs without an uploaded image no longer share one gradient: the genre picks the colour family, the
song id picks one of nine music-inspired styles, the shade and the details, so a song keeps the same
cover forever (no title on it; an uploaded cover still wins). On the card, the song page, search,
profile, "keep listening", the dashboard, the listening strip and link previews. No SQL. Stage 2 (the
owner picks the style) waits for approval. Tests: 1238 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.131 — SC-1: the map shows every creator, also past 1,000](./docs/changelog/v0-11-131.md)** —
Supabase returns at most 1,000 rows per request and drops the rest silently; the map now reads every
creator page by page, but only once there is a full page — below 1,000 it sends the same single query
as before. The details filter reads in chunks of 200 ids. The map's client code (tiles, filters,
markers, labels) is untouched. No SQL. Tests: 1214 pass / 16 skipped / 0 fail.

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
