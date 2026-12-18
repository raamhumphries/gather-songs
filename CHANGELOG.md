# CHANGELOG — Gather Songs

> **Current version**: 0.11.147 (2026-12-18)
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
  per active release (0.11.60 → 0.11.147). Full detail preserved
  verbatim from the pre-reorg CHANGELOG.
- **[`docs/changelog/archived/`](./docs/changelog/archived/)** —
  older releases (0.11.15 → 0.11.59 as full entries; 0.11.25 →
  0.11.71 as Quick-Index summaries; historical hotfix case
  studies).

### 🆕 Latest release

**[0.11.147 — the course files · SEC-2: suggestion attachments readable by every signed-in member](./docs/changelog/v0-11-147.md)** —
For the operator's fullstack course: `CLAUDE.md` (the workflow cycle), a `code-reviewer` subagent, `specs/product.md`
(with why the browser talks to Supabase directly), `specs/stage-1.md` (screen diagram, acceptance criteria) and
`specs/stage-1-checks.md`, run on the live site (16 pass). While reviewing: the `suggestion-files` read policy was
`auth.uid() IS NOT NULL`, so any account could read and list every attachment, private songs included
(§0.11.147-A). `m035` (OT-26) makes it repeat the row's rule — Convention #32.
Tests: 1467 pass / 16 skipped / 0 fail.

### 🆕 Prior release

**[0.11.146 — PW-2: the recovery link that came back in a fragment](./docs/changelog/v0-11-146.md)** —
v0.11.144 fixed the dead link and built the screen; the routing to it never fired. It recognised recovery in
one place by one signal — `exchangeCodeForSession`'s `redirectType`, which only exists when the link returns
as `?code=`. Supabase returned the session in the URL **fragment** instead, which no server route can see, so
`/auth/callback` found nothing and the browser signed the reader in on the home page with no way to set a
password (§0.11.146-A). Recovery is now recognised three ways: `redirectType`, a one-hour `gather_pwreset`
cookie read by the callback, and a client watcher on the fragment and the `PASSWORD_RECOVERY` event.
Tests: 1450 pass / 16 skipped / 0 fail.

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
