# CHANGELOG — Gather Songs

> **Current version**: 0.11.136 (2026-11-22)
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
  per active release (0.11.60 → 0.11.136). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.136 — Fewer server errors: bot probes answered early, previews and guest pages edge-cached](./docs/changelog/v0-11-136.md)** —
About 8% of Worker requests failed on the free plan's CPU limit. A thin `worker.ts` now answers bot
probes with a 404 before Next.js starts, and keeps link-preview images (15 min) and guest page loads
(60 s) in Cloudflare's free edge cache; signed-in members always get fresh pages. The middleware skips
Supabase for guests. Tests: 1308 pass / 16 skipped / 0 fail.

### 🆕 Prior release


**[0.11.135 — SC-12: storage alerts](./docs/changelog/v0-11-135.md)** —
Before every upload the site asks the database whether the files fit in Supabase's 1 GB. A member sees
"try again later" only when their files don't fit; the operator gets an in-app alert at 70%, at 90% and
when a member was refused. One migration m032 (OT-19); before it uploads work as before. The capacity
estimate is updated with real numbers. Tests: 1269 pass / 16 skipped / 0 fail.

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
