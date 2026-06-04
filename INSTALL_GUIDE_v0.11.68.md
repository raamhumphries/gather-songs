# INSTALL_GUIDE — gather-songs v0.11.68

> **What this guide covers:** how to upgrade an existing 0.11.67 install to 0.11.68, OR install 0.11.68 fresh.
>
> **Scope of this release:** v0.11.68 closes all four items from v0.11.67's "Identified but deferred" list — `/pro/[username]/edit` server redirect, `SongCard.tsx`'s save-heart redirect, `SongSuggestions.tsx`'s attachment-access link, AND the broader anti-pattern under the original bullet's "e.g." (the same shape lived inside `GuestPrompt.tsx`'s internal sign-in / register links, used by six callers). **No DB migration, no env-var change, no storage-policy change, no new dependency.** Pure source-tree update.

---

## Path A — Upgrading from 0.11.67 → 0.11.68

If you already have 0.11.67 deployed and running, this is the entire upgrade procedure.

### A.1 — Pull the new code

```bash
git pull origin main
```

(Or extract the v0.11.68 archive on top of your existing checkout.)

### A.2 — Install dependencies *(safe to skip)*

```bash
npm install
```

`package-lock.json` is identical to v0.11.67 modulo the version bump (no new deps added in v0.11.68). If your `node_modules` is hot from a recent v0.11.67 build, you can skip this step entirely.

### A.3 — Build & deploy

```bash
npm run build      # prebuild hook auto-runs build:i18n; rebuilds translations.generated.ts
```

Or, for Cloudflare Workers via OpenNext:

```bash
npm run build:cloudflare
npm run deploy
```

That's it. No DB SQL to paste, no Supabase Dashboard toggle, no env-var to add, no storage-policy SQL. The auth modal will start showing context-specific copy on the previously-context-free call sites the next time a guest hits them.

### A.4 — Verification (optional but recommended)

After deploy, manually verify each of the four closed items:

#### Item 1 — `/pro/[username]/edit`

Open an incognito window, navigate to `/pro/some-existing-username/edit`. Expected:
- Redirect to `/?auth=login&reason=edit-profile&returnTo=%2Fpro%2Fsome-existing-username%2Fedit`
- Modal shows Hebrew banner: "כדי לערוך את הפרופיל שלך, התחבר…"
- After signing in with the matching account, lands back on the editor (NOT the home page)

#### Item 2 — `SongCard.tsx`'s save heart

Sign out. Browse to `/songs`. Click the heart icon on any song card. Expected:
- Redirect to `/?auth=login&reason=save&returnTo=%2Fsongs` (or whatever filter URL was active)
- Modal shows: "כדי לשמור שירים למועדפים עליך להתחבר…" (existing v0.11.56 `auth.reason.save` translation)
- After signing in, lands back on the same `/songs` URL — but the save itself is NOT automatically retried; the user clicks save again now that they're authenticated. This is intentional UX (we don't want to silently perform an action the user might have re-considered).

#### Item 3 — `SongSuggestions.tsx`'s attachment-access link

Sign out. Navigate to a song detail page (`/songs/<id>`) where someone has posted a suggestion with a file attachment (audio/video/text). Click the lock icon next to the attachment file name. Expected:
- Redirect to `/?auth=login&reason=attachment&returnTo=%2Fsongs%2F<id>`
- Modal shows: "כדי לפתוח קבצים מצורפים להצעות (אודיו, וידאו, טקסט) צריך להתחבר…" (NEW v0.11.68 copy that names all three attachment types)
- After signing in, lands back on the song page with the attachment now playable inline.

#### Item 4 — `GuestPrompt.tsx` + six callers

The same anti-pattern lived inside `GuestPrompt.tsx`'s internal sign-in/register links. v0.11.68 wires six callers. For each, sign out, navigate to the surface, click the GuestPrompt's sign-in button, and verify the modal shows the matching context banner:

| Surface | How to trigger | Expected `reason` param | Expected banner copy |
|---|---|---|---|
| Song detail page rating section | `/songs/<id>` → scroll to rating area | `rate` | "כדי לדרג שירים עליך להתחבר…" |
| Song detail page download section | `/songs/<id>` with an uploaded audio file → download zone | `download` | "הורדת קבצים פתוחה רק למשתמשים רשומים…" |
| Song detail page suggestions composer | `/songs/<id>` → suggestions section, composer area at top | `suggest` | "כדי לכתוב הצעה או תגובה על שיר עליך להתחבר…" |
| Listening Mode personal-source-blocked | `/songs` → open Listening Mode → switch source to "השמורים שלי" or similar personal source | `listen_personal` | "מצב האזנה כללי פתוח לכולם, אבל מקורות אישיים…" |
| Map appear-on-map blocked | `/map` → guest-blocked teams panel CTA | `map` | "כדי להופיע על המפה וליצור קשר עם יוצרים אחרים…" |
| Creator review composer | `/pro/<username>` (someone else's profile) → review composer | `review` | "כדי לכתוב ביקורת על יוצר, התחבר או הירשם…" (NEW v0.11.68) |

For each: the URL after click should be `/?auth=login&reason=<KEY>&returnTo=<encoded current path>`. Also verify the "New account" button on the banner variant uses `auth=register` with the same `reason` and `returnTo` (so a guest who chooses register over sign-in still gets the context restored after signup).

If any of these don't behave that way, see the rollback section below.

### A.5 — Rollback

Each of the four items is **independent** and can be reverted individually if needed. The fastest path is to `git revert <v0.11.68 commit>` for a full revert; for surgical reverts:

| Item | Surgical revert |
|---|---|
| `/pro/[username]/edit` | In `src/app/pro/[username]/edit/page.tsx`, restore `if (!user) redirect('/?auth=login')` and remove the `buildAuthRedirectUrl` import. (Leaving `'edit-profile'` in the union and CSV is harmless — they're inert until a call site exists.) |
| `SongCard.tsx` save redirect | Restore the single-line `window.location.href = '/?auth=login'` in `handleSave()`. |
| `SongSuggestions.tsx` attachment | Restore the literal `href="/?auth=login&reason=attachment"` on the `<a>` tag and remove the `usePathname` import + `authPromptHref`/`safeReturnTo` lines from the component body. (Leaving the new CSV row and `case 'attachment'` is harmless.) |
| GuestPrompt + 6 callers | Drop the `reason` prop additions from the six caller files (one line each), then revert `GuestPrompt.tsx`: drop the `usePathname` import + the `reason?: string` prop + the `safeReturnTo`/`loginHref`/`registerHref` constants, and restore the three hardcoded `href="/?auth=login"` and `href="/?auth=register"` strings. (Leaving the new `case 'review'` in `mapAuthReason` and its CSV row is harmless — inert without the caller.) |

There is no DB state to roll back. Storage policies, RLS, env vars, Supabase Dashboard settings are all untouched by v0.11.68.

---

## Path B — Fresh install at v0.11.68

If this is a NEW environment that has never run gather-songs, follow the full setup steps from `README.md` (Sections 1–4). That guide covers Supabase project creation, SQL schema + policies, storage buckets, Cloudflare Workers + OpenNext deploy, env vars, and the Supabase Dashboard toggles.

After completing the README setup, you are at v0.11.68 — there are no v0.11.68-specific steps beyond the README's standard flow. The v0.11.68 changes are entirely inside the source tree (constants, AuthModalTrigger switches, four component files, six caller updates, four CSV rows) and require no operator action.

---

## Pre-existing manual ops still in effect

The following manual ops were introduced in previous versions and remain required for any environment that hasn't run them yet. v0.11.68 does not add or remove any of these.

| Version | Manual op | Required if you haven't already |
|---|---|---|
| 0.11.63 | Run `db/m017_song_lyrics_lang.sql` once in the Supabase SQL Editor | Yes, unless your DB already has `songs.lyrics_lang` column |
| 0.11.50 | Run `db/m016_song_suno_embed_url.sql` once in the Supabase SQL Editor | Yes, unless your DB already has `songs.suno_embed_url` column |
| 0.11.40 | Run `db/m009_lock_song_immutable_fields.sql` once in the Supabase SQL Editor | Yes, unless your DB has the BEFORE-UPDATE trigger on `songs.created_at`/`owner_id` |
| 0.11.36 | Supabase Dashboard → Authentication → Providers → Email → toggle **Confirm email** OFF | Recommended for the auto-login-after-signup flow |
| 0.11.34 | Cloudflare Workers Builds dashboard → Build command = `npm run build:cloudflare` | Yes, if deploying via the Workers Builds dashboard (not via GitHub Actions) |
| 0.11.33 | Cloudflare Workers project (NOT Pages); env vars `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`; optional `SUPABASE_SERVICE_ROLE_KEY` for any server-only privileged code path | Yes |

Fresh installs from `db/schema.sql` get all the above DB changes baked in — those rows of the table only apply when upgrading from a version that predates each migration.

---

## What v0.11.68 explicitly does NOT change

This is a "no surprises" checklist so the operator can confidently deploy without preparing for collateral damage:

- **No new DB migration.** `db/` directory is byte-identical to v0.11.67.
- **No new environment variable.** Same three keys.
- **No new dependency.** `package.json` `dependencies` and `devDependencies` are byte-identical to v0.11.67.
- **No realtime publication change.** `supabase_realtime` includes the same tables as v0.11.67.
- **No storage bucket change.** Same buckets, same policies. The attachment-access link change (item 3) is purely a UX change on the front-door redirect — the storage-bucket SELECT policy that gates the actual file fetch is unchanged.
- **No RLS policy change.** `db/pol.sql` is byte-identical to v0.11.67.
- **No visual / CSS change.** Same Tailwind utilities, same `globals.css`, same design tokens. The glassmorphic sonic-ecosystem aesthetic is byte-identical.
- **No public API change** in `AuthModal` / `AuthModalTrigger` / `buildAuthRedirectUrl` props or return shapes. v0.11.68 widens `AuthRedirectReason` by one literal (`'edit-profile'`), adds three `case` arms (in two switches), and adds one optional prop to `GuestPrompt` (`reason?: string`, default `undefined`, back-compat for any caller not updated). Consumers of the v0.11.67 surface continue to work unchanged.

---

## Identified but deferred (queued for v0.11.69+)

Documented here for completeness; **not action items for the v0.11.68 install**:

- **Navbar's bare `/?auth=login`** — intentional. Global header sign-in / register CTAs are clicked deliberately by the user, not redirected from a blocked action; no context to convey.
- **SEO audit** — explicitly deferred (carried from v0.11.67).
- The "do not touch" set from v0.11.67's brief — LRC karaoke, WebVTT captioning, auto-transcription, test coverage, Core Web Vitals profiling, separate `/notifications` page, global search bar, cover image crop, skeleton loaders, PWA manifest, rate limiting, error boundaries audit — all stay deferred until brought into a specific brief.

After v0.11.68, **only TWO** bare `/?auth=login` callsites remain in the entire codebase (both intentional Navbar CTAs). Every other reachable guest redirect — server-side via `buildAuthRedirectUrl()`, client-side via `window.location.href` (SongCard), client-side via `<a href>` (SongSuggestions attachment), or client-side via `<Link href>` inside GuestPrompt (six callers) — carries a `reason` and a `returnTo`.
