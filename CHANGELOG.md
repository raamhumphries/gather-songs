# CHANGELOG — Gather Songs

> **Current version**: 0.11.93 (2026-10-19)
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
  per active release (0.11.60 → 0.11.93). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.93 — Song versions (S-2)](./docs/changelog/v0-11-93.md)** —
Songs can have versions — demo, acoustic, live, remix and more — each with
its own player (an uploaded file and/or YouTube / Spotify / Suno links), a
few words about it and the people who made it (credits linked to profiles).
Owners manage them on `/songs/[id]/versions`; the song page lists "the
original" + versions, and the team / notes follow the chosen one. Needs
`m021` (operator task OT-8, deferred); until then nothing changes.
Tests: 516 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.92 — New song page (S-1): the "combined" layout](./docs/changelog/v0-11-92.md)** —
The song page the operator picked from the design canvas: a hero band
(cover, title, creator, date, plays, save / share, rating), "ways to
listen" on one side (uploaded file / Suno / YouTube / Spotify, chosen via
`?v=` — YouTube no longer hides the uploaded file), the player with lyrics /
production / suggestions tabs in the centre, and creator, team (from the
production checklist), about, a collaborate CTA and "keep listening" on the
other side. Real versions per song come next (S-2, needs a migration).
Tests: 471 pass / 16 skipped / 0 fail.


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
