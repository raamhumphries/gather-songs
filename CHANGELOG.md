# CHANGELOG — Gather Songs

> **Current version**: 0.11.143 (2026-12-13)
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
  per active release (0.11.60 → 0.11.143). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.143 — U-9: the @handle is chosen by the member](./docs/changelog/v0-11-143.md)** —
The handle stopped being derived from the email address: a neutral placeholder at sign-up, a one-time
prompt after the first sign-in, and a card in the profile editor with an explanation on every step.
Changing it is the member's own call on whether the old address still leads to them. m034 / OT-23 also
replaces the blanket UPDATE on `profiles` with column-level grants, which closes the unconstrained handle
and a member's ability to write their own five-star review average (§0.11.143-A, Convention #29).
Tests: 1421 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.142 — BH-1b: finding "Behind the song"](./docs/changelog/v0-11-142.md)** —
A line under the lyrics in the upload form, a card for the owner under the player while nothing is written
("Not now" hides it), the edit page's link moved next to the lyrics, and messages that fit the song: no
lyrics, a song that plays from YouTube / Suno / Spotify (the site doesn't fetch lyrics from there), or a
version of a writer's lyrics. No SQL. Tests: 1381 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.141 — BH-1: "Behind the song"](./docs/changelog/v0-11-141.md)** —
A song-page tab with the story of the song (how it was born, the line of thought, images and symbols) and
explained lines: tapping a marked line opens its explanation under it, on phones and desktop. The owner writes
it all on `/songs/[id]/behind`. Notes are tied to the text of their lines, so lyric edits never lose them.
m033 / OT-22 (until it runs, the site works as before).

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
