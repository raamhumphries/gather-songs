# CHANGELOG — Gather Songs

> **Current version**: 0.11.95 (2026-10-19)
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
  per active release (0.11.60 → 0.11.95). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.95 — Upload for every member type + only links that play + phone mini player](./docs/changelog/v0-11-95.md)** —
Uploading starts with "what are you uploading?": lyrics only (writers, no
audio), a song with a recording, or a version of another writer's lyrics
(producers / musicians; credit + notification; needs m023, OT-10). Every
YouTube / Spotify / Suno link must be one that plays — the forms say what to
do otherwise (incl. YouTube videos that block embedding) — and stored links
in more shapes now play. The six upload-form issues the C-6 split surfaced are fixed (U-5b): failures
after the song is saved (audio, tags) are reported and shown with a link to
the song instead of passing silently, a cover from a failed save is removed,
the genre is localised on step 3, links and title are trimmed, and the step
dots are accessible. The song page gets a mini player docked to the bottom on
phones once you scroll away while listening (S-5), plus two player fixes
(duration stuck at "--:--", fractional seconds).
Tests: 657 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.94 — Hebrew copy review + song journey + upload form split](./docs/changelog/v0-11-94.md)** —
A full review of the Hebrew UI fixed 63 strings (non-words like "מגיבורים",
literal translations, agreement), 28 malformed slash-imperatives and six role
names that weren't Hebrew — with aliases so profiles that stored the old
spellings keep working (optional m022 cleans the data, OT-9) and a guard test.
Also: "the song's journey" timeline view of versions (S-3), the
UploadSongForm split behind 20 behaviour-lock tests (C-6), and a full
handoff prompt for a new chat. Tests: 571 pass / 16 skipped / 0 fail.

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
