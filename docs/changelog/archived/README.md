# 📦 Changelog archives

> Historical release material preserved per Convention #22
> (history is split, not shortened). Everything here is
> content-immutable — corrections go in newer release notes that
> reference the original, never as edits in place.

---

## What's in each file

### [2026-q2-quick-index.md](./2026-q2-quick-index.md) — Quick Index rows 0.11.71 → 0.11.25

- **Source**: originally the top-of-`.ai-context.md` Quick Index
  table. Relocated to `.ai-context-archive-2026Q2.md` during
  v0.11.76's docs archive split. Split again from that file during
  v0.11.82 docs reorg.
- **Format**: one paragraph-length summary row per release.
- **Coverage**: releases 0.11.71 (SEO Foundation Phase 3) down to
  0.11.25.
- **Search hint**: this is a single big markdown table. `grep` for
  a version, a component name, or a symptom.

### [historical-hotfixes.md](./historical-hotfixes.md) — Deep-dive case studies

- **Source**: originally the "Historical Hotfixes (Full Detail)"
  section of `.ai-context.md`. Relocated to
  `.ai-context-archive-2026Q2.md` during v0.11.76's docs archive
  split. Split again during v0.11.82 docs reorg.
- **Format**: modern-Root-Cause-Log-style deep dives — symptom, root
  cause, fix, lesson.
- **Coverage**: 0.11.18, 0.11.25, 0.11.26, 0.11.32, 0.11.34.
- **Search hint**: `grep` for the release number or the symptom
  string. These read like the modern
  [../../root-cause-log/entries.md](../../root-cause-log/entries.md),
  just from an earlier era.

### [pre-0-11-60.md](./pre-0-11-60.md) — Full CHANGELOG entries 0.11.15 → 0.11.59

- **Source**: originally `CHANGELOG_archive_pre_0_11_60.md` at the
  repo root. Renamed and moved to this folder during v0.11.82 docs
  reorg (content byte-identical).
- **Format**: full `## [0.11.NN]` entries in the same shape as the
  per-version files under `docs/changelog/`.
- **Coverage**: 45 releases, 0.11.15 through 0.11.59.
- **Search hint**: `grep` for a version number to jump into the
  right entry. Each entry starts with a proper H2 header so the
  file is navigable in any editor with a markdown outline view.

---

## What is NOT here

- **Modern release entries (0.11.60 → 0.11.82)** — those live one
  level up under `docs/changelog/v0-11-NN.md`, one file per release.
- **Modern root-cause entries (0.11.59-A and later)** —
  [../../root-cause-log/entries.md](../../root-cause-log/entries.md).
- **Active conventions, permission model, storage matrices** —
  those are current state, not history; see the sibling folders
  under `docs/`.
