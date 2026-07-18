# Deferred Work — v0.11.82+

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.** This is the "what's queued for future releases" list. Items are unordered by relative priority; individual releases pick 1-2 based on complexity and current context. The v0.11.81 planning session captured the initial list from operator input; every release can add/close items here.

---

This section is the canonical "what's next" list — the operator asked for these items to be recorded for future release cycles. Items are unordered relative priority; individual releases pick 1-2 based on complexity and current context.

### ✅ Landing page redesign for new users — CLOSED in v0.11.84

Closed in v0.11.84 with a different shape than originally scoped.
The v0.11.81 note anticipated a "welcome hero + real embedded
`<CreatorMap>` + feature cards + latest-songs feed" combination.
During v0.11.84 planning the operator reshaped the direction: no
real map (a decorative tile instead), no latest-songs feed on `/`
(moved to `/songs` entirely), and no auth-based split (unified for
everyone). The delivered result is a hero-centred composition
with 8 navigation tiles arranged around a `Gather-Songs` +
`לקחת חלק ביצירה` hero band. See
[`docs/changelog/v0-11-84.md`](../changelog/v0-11-84.md) for the
full delta. The `<CreatorMapEmbed>` extraction the original note
imagined stays deferred — nothing in the shipped landing needs
it.

### 🆕 React-component test infrastructure (added by v0.11.84)

The landing composition shipped without a rendering test because
the project has no React component testing library
(`@testing-library/react`) set up — only pure-logic tests exist.
A pure-text i18n-contract test was added instead
(`src/test/landing-i18n-keys.test.ts`), but a proper JSX
smoke-render of `<LandingComposition>` and `<SectionTile>` would
catch tile-slot regressions the i18n contract does not.

**What this release should build**:
- Add `@testing-library/react` + `@testing-library/user-event` as
  dev deps.
- One rendering test for `<LandingComposition>` that asserts: 8
  tiles present, each carries a resolved href pointing at one of
  the expected route strings, primary tiles carry H2, secondary
  H3.
- Optional stretch: one hover-reveal test for `<SectionTile>`
  (mock `matchMedia`, assert the `.landing-tile-detail` visibility
  contract).

**Estimated size**: small — 2-3 hours.

### 🛡️ `safeUrlForCss()` hardening for scheme-relative URLs (soft spot since v0.11.79)
`src/c/map/markerStyles.ts::safeUrlForCss()` accepts URLs starting with `/` — including `//host.example/...` (a scheme-relative URL that a browser resolves as `https://host.example/...`). Not exploitable today (avatar URLs come from Supabase, not user-controlled input), but flagged as a soft spot at v0.11.79. Fix: extend the validator to reject `startsWith('//')` before the `startsWith('/')` accept. One-line change + one test update in `src/test/marker-styles.test.ts` (the pinned "current behaviour — known soft spot" assertion flips from documented-current to documented-hardened).

**Estimated size**: trivial — 30 minutes.

### 🎤 LRC karaoke (time-synced lyrics in Listening Mode)
Time-synced lyrics highlighting the current line as the song plays. Requires a new `songs.lyrics_lrc` column (DB migration m019), an LRC-format parser (`src/lib/media/lrc.ts`), and a per-line render inside `ListeningModePanel.tsx` tied to `currentTime` from `useMediaController`.

**Considerations**:
- The existing `SongLyrics` component renders full lyrics as-is; the LRC path is additive.
- Migration m019 needs to be idempotent + atomic per Convention #19.
- Editing the LRC content requires a new field on the upload/edit song form.

**Estimated size**: medium — 5-8 hours.

### 🔍 Site-wide search bar
A cross-table search UI in the Navbar: songs by title, profiles by name. Unblocks the JSON-LD `SearchAction` in `buildWebsiteSchema()` (currently omitted per v0.11.71 because there's no search).

**Considerations**:
- A single Supabase RPC (or view) that unions `songs` + `profiles` and returns typed rows.
- Client-side debounce + focus trap in the Navbar.
- Locale-aware result links via `localePath()`.

**Estimated size**: medium — 6-10 hours.

### 🧪 Un-skipping the 16 stub tests
Cross-references the Open Issue above. Requires a `gather-songs-test` Supabase project, applied migrations, `.env.test` file with `TEST_SUPABASE_URL` + `TEST_SUPABASE_SERVICE_KEY`, then un-skipping `profile-trigger.test.ts` (3 tests) followed by `rls-isolation.test.ts` (13 tests). Mostly operational (Supabase Dashboard) rather than code work.

**Estimated size**: small — 2-3 hours if the operator provisions the project promptly.

### ⭐ Profile review system phase 2
The auth-redirect reason `review` was added in v0.11.68 and the `CreatorReviewControl` component is wired for the guest-block path, but the actual review UI is minimal. Phase 2 would build a proper review composition flow (rating stars + optional text + edit/delete controls for the reviewer + moderation queue for the profile owner).

**Estimated size**: medium — 4-6 hours.

### 📧 Locale-aware email templates (surfaced by v0.11.85)

Supabase's email templates are **global per event** — one Confirm-Signup
template, one Reset-Password template, etc. v0.11.85 installed Hebrew
versions per operator instruction, but a future English-speaking user
who hits register/reset gets the same Hebrew email. Three workarounds
worth evaluating when the problem becomes real:

1. **Bilingual template** — put Hebrew above English (or vice versa) in
   the same HTML. Ugly but zero engineering.
2. **Supabase Edge Function on the auth webhook** — subscribe to
   `auth.email_send`, read the user's stored locale from `user_metadata`
   (would need to be set by the client at signup), rewrite the email
   body accordingly. Cleaner but adds a new function to maintain.
3. **Two Supabase projects** — one Hebrew, one English, route new signups
   by locale. Extreme; not recommended unless the split becomes
   product-strategic.

**Estimated size**: small (option 1, 30 min) → medium (option 2, 4-6 h)
→ large (option 3, 8+ h).

### 📈 Sender-domain reputation warming (v0.11.85 — monitoring)

Not a code item — an ops one. The first ~50-100 emails from a fresh
domain (`no-reply@gather-songs.com`) often land in spam even when
SPF + DKIM + DMARC are all green. This is normal deliverability
warming behaviour, not a bug. Actions when this happens:

1. Watch **Resend → Logs** for the "Delivered" vs "Bounced" ratio.
2. Ask the first few beta testers to mark the email as "not spam" /
   move it to inbox — this trains Gmail's / Outlook's reputation
   model faster.
3. Do NOT raise the sending volume artificially — natural growth is
   what reputation systems expect.
4. If deliverability stays bad after ~200 emails, consider adding a
   `send.gather-songs.com` subdomain to isolate transactional mail
   from any future marketing mail (recommended by Resend and
   Postmark alike).

**Estimated size**: zero code, ongoing monitoring.
