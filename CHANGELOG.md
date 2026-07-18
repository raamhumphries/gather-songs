# CHANGELOG — Gather Songs

> **Current version**: 0.11.85 (2026-07-18)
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
  per active release (0.11.60 → 0.11.85). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.85 — Email verification via external SMTP + confirmation-pending recovery UI](./docs/changelog/v0-11-85.md)** —
Users can now register with a real email confirmation flow: sign
up → email arrives → click link → logged in. Enabled by wiring
Supabase to Resend (external SMTP provider) via `INSTALL_GUIDE_v0.11.85.md`.
Code side: new "Resend confirmation email" button + "check spam"
hint on the signup success screen (recovery path when the email
doesn't arrive), plus 5 new/updated i18n keys and an 8-test i18n
contract file. Tests: 198 pass / 16 skipped / 0 fail. Root-cause
entry: §0.11.85-A.

### 🆕 Prior release

**[0.11.84 — Landing page rewrite: hero-centred tile composition](./docs/changelog/v0-11-84.md)** —
Replaces the old hero + feature-cards + latest-songs feed at `/`
with a hero-centred composition of 8 navigation tiles (6 primary +
2 secondary). H1 becomes the brand `Gather-Songs`, tagline is
`לקחת חלק ביצירה`. Everyone sees the same page (unified). Closes
the v0.11.81 deferral item. Tests: 190 pass / 16 skipped / 0 fail
(+28 new i18n-contract tests; 162 prior canaries green).

For every other release, see
[`docs/changelog/INDEX.md`](./docs/changelog/INDEX.md).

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
