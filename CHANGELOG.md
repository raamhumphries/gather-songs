# CHANGELOG — Gather Songs

> **Current version**: 0.11.155 (2026-12-21)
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
  per active release (0.11.60 → 0.11.155). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.155 — D-8: the guard that keeps a signup alive, restored](./docs/changelog/v0-11-155.md)** —
m003 was written after a real outage in which every new signup failed, and it fixed the cause AND added a
handler so a failed profile insert could never roll back the account. m034 rewrote the function with only
the first, while saying everything else was unchanged. `m038` / OT-29 restores it, m034's comment is
corrected (comment only — it has already run), and the behaviour is now tested with a negative control
that puts m034's version back and watches the same signup fail.
Tests: 1541 pass locally / 20 against Postgres in CI.

### 🆕 Prior release

**[0.11.154 — D-6 (2 of 2): every RLS invariant is tested](./docs/changelog/v0-11-154.md)** —
All 17 security tests now run against a real Postgres in CI, and the `it.skip` stubs that had sat in the
repository since v0.11.77 are gone. Every deny test has a third member in it or a positive half beside it,
so none can pass by accident. Writing them found two things: a member loses their own suggestion when the
song owner unpublishes the song (recorded for the owner to decide on), and two tests that asserted the
@handle comes from the email — which m034 changed eleven releases ago.
Tests: 1540 pass locally / 17 against Postgres in CI.

### 🆕 Prior release

**[0.11.153 — D-6 (1 of 2): RLS tested on a real Postgres](./docs/changelog/v0-11-153.md)** —
16 security tests have been written-but-skipped since v0.11.77, covering the one layer that actually
enforces authorisation here: 56 policies, with the browser holding only the anon key. The stubs asked for a
second live Supabase project; a `postgres:16` service container in CI needs no account resource, no secrets
and no money. `db/test/apply.sh` builds the database from the project's own SQL unchanged — 26 tables,
98 policies, RLS on all 26 — and the first three tests run against it, including a negative control that
makes the hidden row appear twice over. That control caught itself being wrong first.
Tests: 1540 pass / 6 skipped / 0 fail, plus 3 against Postgres in CI.

### 🆕 Prior release

**[0.11.152 — DOC-1: the handoff archive, and 0 broken links](./docs/changelog/v0-11-152.md)** —
Convention #23 deleted each release's handoff and install guide when it wrote the next pair, while every
past changelog entry's footer linked to its own — 55 dead links across 45 entries, reported at every
release and unfixable without editing history or losing the targets. The ten guides those footers actually
reach were recovered from the commits that deleted them into `docs/changelog/handoffs/`; step 6 now says
`git mv`, not delete. The link check reports 0 for the first time since v0.11.82.
Tests: 1537 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.151 — SEC-3: the dependency backlog · QA-2: checks on every Pull Request](./docs/changelog/v0-11-151.md)** —
~56 open Dependabot alerts (7 critical, 19 high) and 16 open bot PRs, found while answering why Netlify
"keeps failing" — it does not; the red X on PRs is Workers Builds, and only on Dependabot's. `npm audit fix`
plus `happy-dom` 15 → 21 closes the reachable critical; the `@opennextjs/cloudflare` cluster is refused
because npm's "fix" is a DOWNGRADE to 0.2.1 (Convention #34), and the vitest cluster is deferred as its own
job. New `.github/workflows/ci.yml` runs tsc, lint, tests and build on every PR — with placeholder env vars,
so it also runs on Dependabot's PRs. CHK-1 (two-account follow) confirmed by the operator.
Tests: 1537 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.150 — CRS-2: publish time and suggestion count on the song card](./docs/changelog/v0-11-150.md)** —
The last open course gap: every song card now says when it was published ("לפני 3 ימים", the exact date
as a tooltip) and how many suggestions it has (zero included), on `/songs`, `/mine`, `/favs` and profiles.
The count is a PostgREST embedded count in the card's own query, under the same RLS as the song page's
suggestions tab — no SQL, no operator task.
Tests: 1537 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.149 — A11Y-1: image descriptions for screen readers](./docs/changelog/v0-11-149.md)** —
An optional "what the picture shows" field under every uploaded image — song cover (upload and edit),
profile photo, banner — read by screen readers (WCAG 2.1 1.1.1). `m037` / OT-28 adds the three columns and
grants the two `profiles` ones (column-level since m034). Also: squash-merge written down as deliberate
(Convention #33), no end-to-end suite as the test strategy, a new opening for the mentor file.
Tests: 1524 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.148 — CRS-1: follow other members](./docs/changelog/v0-11-148.md)** —
The fullstack course's "follow users", on the plan the operator approved (`docs/design/follow.md`):
a "Follow" button on profiles and the song page's creator card, public counts, private lists
(`/following`), "only people I follow" on `/songs` (one `!inner` query, no id list), a dashboard card and
a `new_follower` notification (one per pair per 7 days). `m036` / OT-27; works as before until it runs.
Plus a hidden `<h1>` for `/write`.
Tests: 1499 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.144 — PW-1: password reset actually resets the password](./docs/changelog/v0-11-144.md)** —
Two defects, one behind the other. The reset email's link died at a Supabase error page because
`redirectTo` carried a `?next=` query string, which the Redirect URLs allow list matches and rejects —
so Supabase fell back to a Site URL saved without `https://`, and the browser resolved that against
Supabase's own host (§0.11.144-A). Behind it, nothing could reset a password anyway: `updateUser`
appeared nowhere, and the link merely signed people in on `/dash` with the password they had forgotten
(§0.11.144-B). New `/auth/reset-password` screen, reached from the callback by `redirectType`.
OT-25 (Supabase Site URL) is a safety net, not a blocker.
Tests: 1436 pass / 16 skipped / 0 fail.

### 🆕 Prior release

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
