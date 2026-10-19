# CHANGELOG — Gather Songs

> **Current version**: 0.11.91 (2026-10-19)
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
  per active release (0.11.60 → 0.11.91). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.91 — Song play counter, checklist split + three checklist fixes](./docs/changelog/v0-11-91.md)** —
`songs.play_count` never moved (no writer; listeners can't UPDATE others'
songs): the site's own player and Listening Mode now count a play once per
song per session through a SECURITY DEFINER `record_song_play` (`m020`,
operator task OT-7 — deferred; until then the counter just stays hidden).
`SongProductionChecklist.tsx` split 958 → 295 lines + five files, behind 19
behaviour-lock tests; the split surfaced three bugs, now fixed: "internal
notes" were shown to every visitor, the reorder error was wiped before it
could show, and roles weren't translated. Tests: 437 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.90 — Page guides on every page + deploy pipeline cleanup](./docs/changelog/v0-11-90.md)** —
A short "what's on this page and what can you do here" popup opens the
first time a visitor reaches each of 17 pages (Hebrew + English; bottom
sheet on phones), with a Navbar "?" to reopen it and a one-click
opt-out. Also: the GitHub Actions deploy, failing on every push since
June, is now manual-only — production deploys through Cloudflare
Workers Builds. Fixes from the operator's screenshots: the map filter
panel no longer hides under the legend, creator reviews appear right
after publishing, and song ratings can be removed. No operator action
required. Tests: 403 pass / 16 skipped / 0 fail.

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
