# INSTALL_GUIDE — Gather Songs v0.11.67

**Upgrading from 0.11.66 → 0.11.67:** *no DB migration, no env var, no storage bucket change, no RLS policy update, no realtime publication change, no new npm dependency.* Pure source-tree update.

```bash
git pull
npm install        # safe to skip — no new deps
npm run build      # auto-runs build:i18n via the prebuild hook
# redeploy to whichever environment you're running
```

That's the entire upgrade. The sections below explain what changed and how to verify the rollout, but no operator action is required.

---

## What's in v0.11.67

This release closes three items deferred from the v0.11.62→v0.11.66 stream:

1. **Home page heading hierarchy** — the three feature-card titles on `/` are now `<h2>` (were `<h3>`), so the home page outline reads `h1 → h2 × 5` with no skipped levels.

2. **`/songs` page heading hierarchy** — new visible `<h2>` "כל השירים" / "All songs" between the page `<h1>` and the song grid. SongCard `<h3>`s are now correctly content-nested under that h2 rather than orphan-h3s under the page h1.

3. **Auth redirect with context** — the larger work. Six server-side redirect call sites that previously did `redirect('/?auth=login')` now do `redirect(buildAuthRedirectUrl('<reason>', '<returnTo>'))`, so the auth modal opens with a context-specific info banner + screen-reader aria-label + post-login navigation back to the original guarded page.

| Page | Reason | `returnTo` |
|---|---|---|
| `/songs/new` | `upload-song` | `/songs/new` |
| `/songs/[id]/edit` | `edit-song` | `/songs/${id}/edit` |
| `/dash` | `view-dashboard` | `/dash` |
| `/mine` | `view-mine` | `/mine` |
| `/favs` | `view-favorites` | `/favs` |
| `/inbox` | `message-creator` | `/inbox?to=${toParam}` if `?to=` present, else `/inbox` |

`/pro/[username]/edit` deliberately stays at the legacy `redirect('/?auth=login')` — no clean match in the 11-reason union; queued for a future patch.

The full diff plus rationale lives in the v0.11.67 entry of `CHANGELOG.md`.

---

## Verification checklist

After deploying, walk through these to confirm everything landed correctly. Each step is a minute or less.

### 1. Heading hierarchy (visible result, no tools needed)

**`/` (home page):**
- Open the home page logged out.
- Open browser dev tools → Elements panel.
- Search for `<h2`. You should see at least 5 hits: the three feature cards (Upload / Partners / Contracts) PLUS "Latest Songs" PLUS the CTA section.
- Search for `<h3`. The only hits should be inside the empty-state card ("No songs yet") AND inside SongCard tiles (when songs are listed). Neither is a top-level page section.

**`/songs` (songs listing page):**
- Open `/songs` (logged in or out, doesn't matter).
- Search for `<h2` in dev tools. You should see "כל השירים" / "All songs" above the song grid.
- Search for `<h3`. The hits should all be SongCard tile titles inside the grid.

If you use a screen reader: pressing `H` on either page should walk every top-level section in document order without skipping levels.

### 2. Auth redirect with context (smoke test)

Log out (open in an incognito window if easier). Then:

**`/songs/new`** — visit the URL directly while logged out. The modal should open with the Hebrew info banner *"כדי להעלות שיר, התחבר או הירשם. ההרשמה חינמית, לוקחת פחות מדקה — ומיד אחרי הרישום תחזור/י לעמוד ההעלאה."* (English locale renders the English equivalent.)

**`/dash`** — same flow. Info banner: *"כדי לראות את האזור האישי שלך, התחבר או הירשם..."*

**`/mine`**, **`/favs`**, **`/songs/[some-real-id]/edit`** — same pattern, each with their reason-specific message.

**`/inbox?to=<some-uuid>`** — info banner: *"כדי לשלוח הודעה ליוצר, התחבר או הירשם..."* AND when you finish signing up, the modal should navigate to `/inbox?to=<same-uuid>` — NOT just `/inbox`. Verifies `returnTo` survives the encoding round-trip.

**Post-login returnTo test**: log out, visit `/songs/new`, the modal opens. Register a new account (or sign in to an existing one). After successful sign-in, you should land on `/songs/new` — NOT on the home page. (Verify with a fresh window if your browser cache muddles the test.)

### 3. Screen-reader aria-label (manual SR test)

If you have NVDA, JAWS, VoiceOver, or TalkBack:

1. Log out.
2. Navigate to `/songs/new`.
3. As the modal opens, the screen reader should announce something like "Sign-in dialog — required to upload a new song" (English locale) or the Hebrew equivalent (Hebrew locale).
4. Compare with the legacy modal opened by the navbar "Sign in" link: it announces with the visible heading "Welcome back" / "ברוכים השבים" instead. Both are accessible — just at different specificity levels.

### 4. Open-redirect protection (security check)

These should all FAIL gracefully (the modal opens, sign-in succeeds, and the user lands somewhere safe — never the attacker's site):

- `/?auth=login&reason=upload-song&returnTo=https://evil.example.com/path`  
  Should sign in and `router.refresh()` (the protocol check rejects the external URL).
- `/?auth=login&reason=upload-song&returnTo=//evil.example.com/path`  
  Should sign in and `router.refresh()` (the protocol-relative `//` check rejects it).
- `/?auth=login&reason=upload-song&returnTo=javascript:alert(1)`  
  Should sign in and `router.refresh()` (doesn't start with `/`).
- `/?auth=login&reason=upload-song&returnTo=/songs/new`  
  Should sign in and `router.push('/songs/new')`. **This one IS supposed to work** — it's the happy path.

If any of the first three actually navigates to the attacker URL, **stop the deploy** and file an issue — the three-layer protection has a bug.

### 5. Audit greps (CI / pre-commit sanity)

Run from the repo root:

```bash
grep -rn "useRef<[^>]*>()" src/ --include="*.tsx" --include="*.ts" | grep -v "useRef<[^>]*>(null)"
grep -rn "useState(() =>" src/ --include="*.tsx" --include="*.ts"
grep -rn "console\.log" src/ --include="*.tsx" --include="*.ts"
```

All three must return **zero lines**. v0.11.67 ships with zero hits on each; if a future patch adds a hit, fix the patch before merging — these are the project's React/TS hygiene invariants.

```bash
npx tsc --noEmit
```

Must exit with status 0 and no output. v0.11.67 ships clean.

```bash
npx next build
```

Must compile 18 of 18 pages. v0.11.67 ships clean.

---

## What did NOT change

- **No DB migration** — no SQL to paste into the Supabase SQL Editor. The migration list (`m001` through `m017`) is unchanged.
- **No env vars** — `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and the optional `SUPABASE_SERVICE_ROLE_KEY` stay as they were.
- **No storage bucket policy change** — `m002_public_song_files_select.sql` (the v0.11.27 guest-listening policy) is unaffected. The `avatars` / `song-covers` / `song-files` / `suggestion-files` access matrix is unchanged.
- **No RLS update** — every existing policy continues to work identically.
- **No realtime publication change** — `messages`, `notifications`, `creator_reviews`, `song_production_checklist` etc. stay in `supabase_realtime` as before.
- **No new npm dependency** — `package.json` only bumped the version field.

---

## Rollback procedure

If something goes wrong post-deploy:

```bash
git revert <v0.11.67-commit-sha>
npm install        # restores 0.11.66's package-lock if needed
npm run build
# redeploy
```

Rollback is safe because v0.11.67 changed **no persistent state** (no DB migration, no env var, no storage policy). Every change is in the source tree.

If a specific feature regresses but you don't want to revert the entire release, the three items are independent:

- **Item 1 (home page h2)** revert: change `<h2>` → `<h3>` on line 198 of `src/app/page.tsx` (also update the closing tag).
- **Item 2 (/songs h2)** revert: delete the `<h2 className="font-semibold text-white text-lg mb-3">…</h2>` block in `src/c/sng/SongsPageClient.tsx`'s `<main>` element.
- **Item 3 (auth redirect)** revert: replace each `redirect(buildAuthRedirectUrl(…))` call with `redirect('/?auth=login')` in the six modified server pages. Remove the new `initialAriaLabel` + `returnTo` props from AuthModal calls.

Each item is touch-and-go independent of the others; no cross-coupling.

---

## Open issues unrelated to v0.11.67

These were known before v0.11.67 and remain open:

- **Google OAuth login works only for the project owner.** Most likely cause is the Google Cloud OAuth Consent Screen sitting in *Testing* mode (whitelists test users only). Action required in Google Cloud Console + Supabase Auth Redirect URLs. Not in code — `AuthModal.tsx` uses the standard Supabase OAuth flow correctly.

---

## Next-version queue

Items identified during v0.11.67 work that are queued for future patches (not in scope here):

- `/pro/[username]/edit` server redirect — currently still `redirect('/?auth=login')` (no reason, no returnTo). No clean match in the 11-reason union; adding `'edit-profile'` would mean extending the union. Queued.
- Client-side `auth=login` links that emit legacy single-word reasons (e.g. `SongCard.tsx`'s `window.location.href = '/?auth=login'`, `SongSuggestions.tsx`'s `reason=attachment`) — they work today but could be tightened. Queued.
- SEO audit — explicitly deferred by the brief.
- Time-synchronised lyrics (LRC karaoke), captioning / WebVTT, auto-transcription — explicitly out of scope per the brief.

---

*End of INSTALL_GUIDE v0.11.67.*
