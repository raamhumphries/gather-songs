# CHANGELOG — Gather Songs

> **Current version**: 0.11.99 (2026-10-20)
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
  per active release (0.11.60 → 0.11.99). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.99 — Compare two versions (S-4)](./docs/changelog/v0-11-99.md)** —
The design the operator picked (ב׳): `/songs/[id]/compare` — one player with a
big A/B switch that carries on from the same second in the other version, two
version selects, the waveform, and what's playing. The "compare versions"
entry shows only when two of the song's versions have uploaded audio files
(YouTube / Spotify / Suno can't be timed). Tests: 723 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.98 — Map fix + CreatorMap split (C-8)](./docs/changelog/v0-11-98.md)** —
Fixes two map problems the operator reported: the base map vanished as soon as
a visitor started picking a point for the distance filter (React rewrote the
Leaflet container's classes), and filter results looked gone when they were
outside the visible map (the map now moves to them when none is visible). And
the /map page body went from 753 to 442 lines: pure filter helpers, a
team-menu hook and three display parts in `src/c/map/`, moved verbatim behind
a 17-test behaviour lock written first. Nothing changes for users.
Tests: 706 pass / 16 skipped / 0 fail.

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
