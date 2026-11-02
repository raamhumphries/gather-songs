# CHANGELOG — Gather Songs

> **Current version**: 0.11.130 (2026-11-02)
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
  per active release (0.11.60 → 0.11.130). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.130 — The rights record, R-2: free external timestamps and "download the record"](./docs/changelog/v0-11-130.md)** —
After each contract-type change the site asks a free RFC 3161 authority (FreeTSA, DigiCert fallback)
to stamp the new record row's hash — only the hash leaves the site; the history shows the stamp; the
owner can download the record as a JSON file with how to check it without the site (not legal
protection, not a contract). One small SQL file (m030, OT-17, after OT-16). Tested against a local
`openssl ts` authority — the real ones aren't reachable from the sandbox. Tests: 1204 pass /
16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.129 — M-1: city, council and settlement boundaries on the map, with names, and a filter by them](./docs/changelog/v0-11-129.md)** —
The outlines of 235 cities and councils at every zoom, and of 925 settlements (kibbutzim, moshavim,
villages) when zoomed in, with every name and no overlaps (Ministry of Interior open data); the
filters gain "City / local authority", where a regional council opens into its settlements.
Built beside the map (Convention #27). Nothing for the operator to do. Tests: 1172 pass /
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
