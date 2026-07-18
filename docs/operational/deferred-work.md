# Deferred Work — v0.11.82+

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.** This is the "what's queued for future releases" list. Items are unordered by relative priority; individual releases pick 1-2 based on complexity and current context. The v0.11.81 planning session captured the initial list from operator input; every release can add/close items here.

---

This section is the canonical "what's next" list — the operator asked for these items to be recorded for future release cycles. Items are unordered relative priority; individual releases pick 1-2 based on complexity and current context.

### 🆕 Landing page redesign for new users (added by operator in v0.11.81)
The current home page (`src/app/page.tsx`) is not ideal for first-time visitors. The operator flagged it explicitly: `"העמוד הפותח שמשתמש חדש מקבל כשהוא נכנס לאתר לא טוב ואני מעדיף שיתחיל ישר מעמוד קבלת פנים שכולל את מפת היוצרים ומסביר בקצרה שהאתר נועד לעזור ליוצרים חדשים ליצור שיתופי פעולה ומה יש לאתר להציעה למשתמש בעמודים השונים."` (Loose translation: "The opening page a new user gets when entering the site is not good; I prefer starting directly with a welcome page that includes the creator map and briefly explains that the site is meant to help new creators create collaborations, and what the site has to offer the user across the various pages.")

**What this release should build**:
- A welcome-oriented home page (still at `/`) that starts with a concise "what is Gather Songs and why" hero copy.
- An embedded creator map preview showing pins of active creators (probably a lightweight embed of the existing `<CreatorMap>` — read-only, no clustering interactions needed).
- A brief "what each area of the site offers" section — probably a set of feature cards for `/songs`, `/map`, `/net`, `/write`, `/deals`, etc. with one-line descriptions.
- Preserve the existing "latest songs" surface for returning users (or move it lower on the page).

**Considerations**:
- Guest-vs-signed-in split — signed-in returning users may want the current `/` behaviour; consider a conditional layout (or a "skip intro" for returning users).
- Mobile layout — the map preview should not eat the fold on small screens.
- SEO — home page currently ranks; keep the H1 + meta description sensible after the redesign.
- The creator map embed shares code with `/map` — consider extracting a shared `<CreatorMapEmbed>` component for the read-only preview usage.

**Estimated size**: medium — 6-10 hours. Touches `src/app/page.tsx` + possibly a new `<CreatorMapEmbed>` + design-system decisions for the welcome hero.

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
