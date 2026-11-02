# CHANGELOG — Gather Songs

> **Current version**: 0.11.126 (2026-11-02)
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
  per active release (0.11.60 → 0.11.126). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.126 — Role-based profiles, stage 2b: the service page, "request a quote", and the operator's batch day](./docs/changelog/v0-11-126.md)** —
Service providers list their services as cards (turnaround, remote, a line of their own) from
switches in the editor; visitors fill a short "request a quote" form that opens the inbox with
the message drafted. Two-family profiles get a bar of section links. Everything the operator
needs to do is now on one page with instructions. No new SQL (m028). Tests: 1133 pass /
16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.125 — The rights record, R-0 + R-1: honest wording, a default contract type, and a log nobody can delete](./docs/changelog/v0-11-125.md)** —
The contract type is a declared intent, not a contract. Each person can set a default (public on
the profile, with every change and its reason); a new song starts from it; changing a type asks
why. Every change goes into an append-only, hash-chained record that nobody can edit or delete.
The site no longer promises "clear ownership" or "copyright protection". One migration (m029,
operator task OT-16), works before it runs. Tests: 1112 pass / 16 skipped / 0 fail.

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
