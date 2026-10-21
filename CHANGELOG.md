# CHANGELOG — Gather Songs

> **Current version**: 0.11.122 (2026-10-21)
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
  per active release (0.11.60 → 0.11.122). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.122 — The map, fixed for good: filters, legend, no tile basemap (+ see-through glass across the site)](./docs/changelog/v0-11-122.md)** —
Glass surfaces were see-through since Next 16 (the CSS pipeline dropped the unprefixed
`backdrop-filter`, §0.11.122-A); the map's filters now own the map while open — a bottom sheet on
phones, a panel inside the map on computers, other overlays hidden (§0.11.122-B); the legend
sits under the map; no tile basemap — coastline + city names shipped with the site, distances
from the coordinates as before. Tests: 1048 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.121 — The partner approves the agreement (K-3)](./docs/changelog/v0-11-121.md)** —
The owner names one partner (from the song's team or by @username); the partner approves or
comments in the song's "Agreement" tab; an owner edit cancels earlier approvals; both sides
get notifications. One migration (m027, operator task OT-14, after OT-13). Tests: 1035 pass /
16 skipped / 0 fail.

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
