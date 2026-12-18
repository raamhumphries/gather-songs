# Permission Model — CRITICAL FOR FUTURE WORK

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.** Read this before touching auth, RLS, or any user-facing data path. Complements [storage-buckets.md](./storage-buckets.md) and the RLS policies in `db/pol.sql`.

---

The app has **3 access tiers**. When adding any new feature, the question is: which tier can use it?

### Tier 1 — Guest (no auth)
Can do **passive consumption**:
- Browse home page, song lists, profiles
- View the creator map
- **Listen to public songs** (incl. uploaded audio files — added in 0.11.27)
- View comments/suggestions on public songs (the text — not their attachments)
- See how many followers a member has and how many they follow (v0.11.148, `follow_stats`)

Cannot do **anything that requires user identity**:
- Rate, save, suggest, message, upload, download, appear on map

### Tier 2 — Authenticated registered user
Everything Tier 1 can do, **PLUS** any action that needs identity:
- Rate, save, suggest, message, upload, **download**, appear on map
- Open a suggestion's attachment — **only one they could see as a row**
  (not deleted; song public or theirs), or one they uploaded. Since v0.11.147
  (m035 / OT-26); before it, any signed-in member could read every attachment
  (§0.11.147-A, Convention #32).
- **Follow / unfollow** other members, and see **their own** follow lists only (v0.11.148, m036 / OT-27: RLS on `user_follows` returns only rows the reader is in; other people's lists are never readable — the numbers come from `follow_stats()`, SECURITY DEFINER)
- Edit own profile, see private inbox
  - **Since v0.11.143 (m034), "edit own profile" is column-scoped.**
    `authenticated` no longer holds UPDATE on the `profiles` table; it holds
    UPDATE on a LIST of columns. `username` and the cached review aggregates
    are not on it. See "The @handle" below — and if you add a member-editable
    column to `profiles`, it is NOT writable until it is granted. (v0.11.149:
    m037 grants `avatar_alt` / `cover_alt` itself.)

**Since v0.11.85 — email confirmation gate**: a fresh signup does NOT
land the user in Tier 2 immediately. Supabase's `signUp()` returns a
null session, and the user is shown a "check your email" screen with a
resend button; they must click the link inside the email to be
promoted to Tier 2. Operational prerequisite for this to work at all:
external SMTP configured (Resend + verified `gather-songs.com` domain
+ `Confirm email` toggle ON in Supabase Providers → Email). See
operator task OT-1,
[`../operator-tasks/OT-1-email-delivery-resend.md`](../operator-tasks/OT-1-email-delivery-resend.md)
(moved there from `INSTALL_GUIDE_v0.11.85.md` in v0.11.86).

**Status: DONE — verified on the live database on 2026-12-15**, not from
the dashboard but from the data (`../operator-tasks/where-are-we.sql`). Of
11 accounts, **4 confirmed by clicking a real link**: the gap between
`confirmation_sent_at` and `email_confirmed_at` is positive, the longest
26.9 s, which only happens when a delivered message is opened and its link
followed. **0** accounts were auto-confirmed, so the `Confirm email` toggle
is ON. The other 6 were confirmed with no mail ever sent — Google sign-ups,
where Google vouches for the address itself. One account remains
unconfirmed: a real person who was sent a mail and never clicked.

Do not re-assert that this is outstanding without re-running that query —
the stale "not yet confirmed done" line here sent a v0.11.143 session down
the wrong path.

Between signup submit and link click, the account exists in
`auth.users` with `email_confirmed_at = NULL`. Sign-in attempts return
"Invalid login credentials" (Supabase's canonical error for this
state). The user is effectively in Tier 1 until they confirm.

### Tier 3 — Song owner
Everything Tier 2 can do, **PLUS** ownership-only operations on their songs:
- Edit metadata, change contract type, delete files
- (Cannot rate their own song — DB enforces this in `song_ratings_insert`)

### Tier 2.5 — "Self-only" data on `profile_private` (v0.11.74)

`profile_private` is a 1:1 mirror of `profiles` holding privacy-sensitive columns: `phone`, `email_public`, `phone_public`, `map_lat`, `map_lng`, `map_location_label`. RLS is `auth.uid() = id` on every operation. Direct reads/writes are scoped strictly to the owner. The two access patterns that EXPOSE any of this data to non-owners are:

1. **The `public_map_creators` view** — `WITH (security_invoker = false)` bypasses `profile_private` RLS but enforces the privacy gate via its WHERE clause (`profiles.show_on_map = true AND profile_private.map_lat IS NOT NULL`). anon + authenticated have SELECT on the view. Non-opt-in users are filtered at the DB level — no application-layer WHERE clause needed.

2. **The `update_my_map_location()` RPC** — `SECURITY INVOKER`, callable only by `authenticated`. Updates both `profiles.show_on_map` AND `profile_private.map_lat/map_lng/map_location_label` atomically. Caller can only affect their own row because the function uses `auth.uid()` as the target.

`phone` / `email_public` / `phone_public` have no read or write path outside the owner-self direct table access today. When phone editing is later wired into the UI (the translation keys `profile_edit.field_phone` / `_public` exist but aren't rendered yet), the form's save handler can `.update()` `profile_private` directly because it's owner-only and single-table — no RPC needed.

### The rights record — `rights_log` (v0.11.125, m029 / OT-16)

Append-only by design (docs/design/rights-record.md §5):

- **Nobody writes to it directly.** `anon`, `authenticated` and `service_role` have SELECT at most; no INSERT / UPDATE / DELETE. Rows come only from `rights_log_append()` (SECURITY DEFINER, `REVOKE ALL … FROM PUBLIC, anon, authenticated`), called by triggers on `profiles` (default changed) and `songs` (created / type changed / deleted), inside the same transaction as the change.
- **A guard trigger** refuses UPDATE / DELETE / TRUNCATE for everyone, superuser included, except filling the three `tsa_*` columns once (R-2). A superuser can still disable the trigger; the SHA-256 chain (`prev_hash` → `row_hash`) makes that detectable (`rights_log_check()`), and R-2's external timestamps pin it in time.
- **Read (RLS):** `profile_id = auth.uid() OR actor_id = auth.uid()` — your default's rows, your songs' rows, what you did. Guests and others read a person's DEFAULT history only through `contract_default_history(profile)` (SECURITY DEFINER, no `note` column). From R-3, a song's collaborators will read its rows too.
- **Change with a reason:** `set_my_default_contract()` and `set_song_contract_type()` are SECURITY INVOKER (the existing `profiles` / `songs` update policies still gate the row) and pass the reason / note to the trigger through transaction-local settings.
- **No foreign keys:** rows outlive the song and the account (names are kept as they were).
- **Timestamps (v0.11.130, m030 / OT-17):** `attach_rights_timestamp(id, provider, token, at)` is SECURITY DEFINER, EXECUTE for `authenticated` only (revoked from PUBLIC / anon). It fills `tsa_*` only when `tsa_token IS NULL` and the row is the caller's (`profile_id` or `actor_id`). Called by `POST /api/rights/stamp` (server; no input — always the caller's newest row) after it checked the TSA's answer. A hand-written bogus token only fails its own check (the token is signed by the TSA); `contract_default_history()` now also returns `tsa_at`, `tsa_provider`.

### The @handle — `profiles.username` (v0.11.143, m034 / OT-23)

The handle is the profile's public ADDRESS (`/pro/<handle>`), so it is the
one column on `profiles` a member may not write freely.

**The hole this closed.** Until m034, `GRANT UPDATE ON profiles TO
authenticated` plus `profiles_update_own` (which checks only WHOSE row it is)
meant a member could write ANY column of their own row from the browser with
the anon key. Two columns made that damaging:

- `username` — no CHECK, no length limit. `admin`, mixed case (which breaks
  the exact-match lookups in `/pro`, `PartnerPicker` and the credit resolver),
  or a megabyte of text were all accepted.
- `average_review` / `review_count` — trigger-maintained aggregates, so **a
  member could write their own five-star average.** On a site where people
  choose collaborators by rating, this was the more damaging of the two.

**The fix is the grant, not the constraint.** m034 replaces the blanket grant
with column-level UPDATE grants; `username`, `username_chosen`,
`username_changed_at`, `average_review`, `review_count`, `id`, `created_at`
and `updated_at` are left out. The list is derived from `information_schema`
when the migration runs, so re-running it after a later migration picks up
that migration's columns. **Adding a member-editable column to `profiles`
means re-running m034** (it is idempotent) or the column is read-only.

A `CHECK (username ~ '^[a-z0-9_.-]{1,64}$') NOT VALID` backs it up. It is
deliberately looser than the app's own 2–30 rule: a CHECK is re-evaluated on
every later UPDATE of a row, so one tighter than the data would leave a member
holding a legacy handle unable to save their profile at all, and the only way
out would be renaming them — which changes their public address. `NOT VALID`
binds every future write immediately and judges no existing row.

**Writing a handle** goes through `change_my_username(p_username,
p_keep_redirect)` — SECURITY DEFINER, EXECUTE for `authenticated`. It re-applies
every rule from `src/lib/username.ts` (format, reserved list via
`username_reserved`, the `user_` prefix kept for seeded placeholders), plus
three the browser cannot enforce: a 30-day cooldown (the FIRST choice is free,
`username_changed_at IS NULL`), a 90-day quarantine on a released handle, and
refusal of a look-alike of someone else's handle (`username_skeleton`, indexed).
The look-alike gate matters here specifically because the handle is how a
person is tagged in a version's credits, and those credits feed `rights_log`.

**`username_history` is NOT public.** A public row saying "dana_levi is now
anon_7f3" would re-create exactly the link a member changing her handle for
privacy asked to break. RLS is `auth.uid() = profile_id`; `authenticated` has
SELECT only; nobody has INSERT / UPDATE / DELETE (only the SECURITY DEFINER
function writes), the same shape as `rights_log`. When the member asks NOT to
forward the old address, `profile_id` is stored as **NULL** — the handle is
still quarantined, but the row holds no link back to the person.

**Reading it** goes through `resolve_username(p_username)` — SECURITY DEFINER,
EXECUTE for `anon` + `authenticated`, used by `/pro/[username]` instead of a
404. It returns one string and never exposes the table, and returns NULL when
forwarding is off, when somebody else holds the handle now, and before m034.

**`username_available(p_username)`** (SECURITY DEFINER, `authenticated`) answers
`ok` / `taken` / `reserved` / `lookalike` for the live field. It reveals nothing
that `profiles_select_public USING (true)` does not already.

**Sign-up no longer leaks the email.** `handle_new_user()` seeds
`user_<8 hex of uuid>` instead of the email local-part. `display_name` is
unchanged and, for a Google sign-up, is still the real name Google supplies —
visible and editable, deliberately not rewritten behind members' backs.

### When You Need to Gate a New Action

**DO NOT** silently disable buttons or return 401. The product principle is:
> Every block must tell the user that it's removed by signing up.

**The pattern:**
```tsx
import { GuestPrompt } from '@/c/ui/GuestPrompt'

// Option A — inline (small text link)
{!isAuthenticated && <GuestPrompt action="rate song" />}

// Option B — banner (above the blocked area)
{!isAuthenticated && (
  <GuestPrompt action="add reaction" variant="banner" />
)}

// Option C — replace the button entirely
{isAuthenticated ? <RatingControl /> : <GuestPrompt action="..." />}
```

The component lives in `src/c/ui/GuestPrompt.tsx` and is the **single source of truth** for guest-blocking UX language. Don't duplicate the "sign up to unblock" text anywhere else.

### Server-side guest redirects — `buildAuthRedirectUrl()` (v0.11.67)

When a server component needs to redirect an unauthenticated request to
the auth modal, use `buildAuthRedirectUrl(reason, returnTo)` from
`src/lib/constants.ts`. It produces a URL that carries BOTH a
context-aware reason (for the modal info banner + screen-reader
aria-label) AND a `returnTo` (so the user lands back on the original
guarded page after sign-in instead of the home page).

```ts
// In a server component / route handler (v0.11.67+ pattern)
import { buildAuthRedirectUrl } from '@/lib/constants'

if (!user) redirect(buildAuthRedirectUrl('upload-song', '/songs/new'))
```

The six server-side call sites updated in v0.11.67:

| Page | Reason | `returnTo` |
|---|---|---|
| `/songs/new` | `'upload-song'` | `'/songs/new'` |
| `/songs/[id]/edit` | `'edit-song'` | `` `/songs/${id}/edit` `` |
| `/dash` | `'view-dashboard'` | `'/dash'` |
| `/mine` | `'view-mine'` | `'/mine'` |
| `/favs` | `'view-favorites'` | `'/favs'` |
| `/inbox` | `'message-creator'` | `` `/inbox?to=${encodeURIComponent(toParam)}` `` if `?to=` present, else `'/inbox'` |

**Reason values** are constrained by the `AuthRedirectReason` union in
`src/lib/constants.ts` — eleven hyphenated literals. Six have live call
sites; the other five (`save-song`, `rate-song`, `suggest-edit`,
`appear-on-map`, `add-review`) are reserved for future server-action
redirects. Translations only exist for live reasons — per the
"don't invent reasons" rule, adding a literal to the union does NOT
require shipping a translation row until a real call site exists.

**`returnTo` security**: `buildAuthRedirectUrl()` substitutes `'/'` if
the path doesn't start with `'/'`; `AuthModalTrigger.sanitizeReturnTo()`
re-validates and additionally rejects `'//'` prefixes (protocol-
relative URLs); `AuthModal.navigateAfterLogin()` re-validates a third
time. Three independent checks on a security-relevant parameter is
defence in depth; never relax any of them without auditing the other
two at the same time.

**Legacy single-word reasons** (`contact`, `message`, `map`, `rate`,
`save`, `suggest`, `upload`, `download`, `team`, `listen_personal`)
remain supported by `mapAuthReason()` — they're emitted by client-side
`<GuestPrompt>` callers, the CreatorMap popup, and `ListeningMode`.
**Do not duplicate** a legacy reason and a v0.11.67 hyphenated reason
that mean the same thing; use the v0.11.67 hyphenated form in NEW
code, and migrate legacy call sites only if you're already touching
that file for another reason.

`AuthModalTrigger` is mounted in `src/app/layout.tsx` for unauthenticated
visitors, so `?auth=…&reason=…&returnTo=…` works from any route — you do
not need to mount the trigger per-page. (The home page also wraps the
"join free" CTA in a button-form `<AuthModalTrigger mode="register">` —
that's a different invocation pattern and stays.)

### When you add a new gated action

1. Add a literal to `AuthRedirectReason` if no existing one fits.
2. Add a `case` to `mapAuthReason()` AND `mapAuthReasonAria()` in
   `AuthModalTrigger.tsx` returning the right translation key.
3. Add two CSV rows: `auth.reason.<KEY>` and `auth.reason.<KEY>.aria`.
4. Call `redirect(buildAuthRedirectUrl('<KEY>', '<currentPath>'))` from
   the server component.

Don't skip step 3 — without the translation keys, `t()` falls back to
the raw key as the visible string and SR users hear "auth.reason.x.aria"
out loud.
