# INSTALL_GUIDE — gather-songs v0.11.71

> **What this guide covers:** how to upgrade an existing 0.11.70 install to 0.11.71, OR install 0.11.71 fresh.
>
> **Scope of this release:** v0.11.71 ships SEO Foundation Phase 3 — `schema.org` JSON-LD structured data on three pages (`/`, `/songs/[id]`, `/pro/[username]`). It's a source-only change: **no DB migration, no env-var change, no storage-policy change, no new dependency, no Supabase Dashboard toggle, no `og-default.png` follow-up** (still pending from v0.11.69 — see section B if not yet uploaded).

---

## Path A — Upgrading from 0.11.70 → 0.11.71

If you already have 0.11.70 deployed and running, this is the entire upgrade procedure.

### A.1 — Pull the new code

```bash
git pull origin main
```

(Or extract the v0.11.71 archive on top of your existing checkout.)

### A.2 — Install dependencies *(safe to skip)*

```bash
npm install
```

`package.json` and `package-lock.json` are identical to v0.11.70 except for the version bump. **No new dependencies in v0.11.71** — JSON-LD is plain JSX output, no additional library.

### A.3 — Build & deploy

```bash
npm run build      # prebuild hook auto-runs build:i18n; rebuilds translations.generated.ts (unchanged this release)
```

Or, for Cloudflare Workers via OpenNext:

```bash
npm run build:cloudflare
npm run deploy
```

That's it. No SQL to paste, no Supabase Dashboard toggle, no env-var to add, no storage-policy SQL.

### A.4 — Verification (recommended)

After deploy, verify three things:

#### Item 1 — Each of the three target pages emits one `<script type="application/ld+json">` block

```bash
# Replace <song-id> with a real public song UUID from your DB.
curl -s https://gather-songs.com/ | grep -c 'application/ld+json'
# Expected: 1

curl -s https://gather-songs.com/songs/<song-id> | grep -c 'application/ld+json'
# Expected: 1

# Replace <username> with a real profile username.
curl -s https://gather-songs.com/pro/<username> | grep -c 'application/ld+json'
# Expected: 1
```

A response of `0` means the JSON-LD didn't render — check that the deploy went through and that you're hitting a public song (private songs deliberately emit no structured data, per the privacy gate).

#### Item 2 — The JSON-LD is valid JSON with the right `@type`

```bash
# Inspect the home page payload.
curl -s https://gather-songs.com/ | \
  python3 -c "
import sys, re, json
html = sys.stdin.read()
m = re.search(r'<script type=\"application/ld\+json\">(.+?)</script>', html, re.DOTALL)
if not m:
    print('NO JSON-LD'); sys.exit(1)
# Unescape \u003c → < (defensive — the inner JSON is already valid;
# this is only to round-trip on inspection).
data = json.loads(m.group(1).replace('\\\\u003c', '<'))
print('OK home  @context:', data.get('@context'))
print('OK home  @graph types:', [n.get('@type') for n in data.get('@graph', [])])
"
```

Expected output:
```
OK home  @context: https://schema.org
OK home  @graph types: ['WebSite', 'Organization']
```

Repeat for `/songs/<id>` (should see `@type: MusicRecording`, `byArtist` with the creator's name, and `aggregateRating` if the song has ratings) and `/pro/<username>` (should see `@type: Person`, `knowsAbout` from the profile's expertise tags, `sameAs` for any social URLs).

#### Item 3 — Google Rich Results Test (the gold-standard check)

The above curl tests confirm we emit the JSON-LD; the Rich Results Test confirms Google **accepts** it for rich-result eligibility.

1. Open `https://search.google.com/test/rich-results`.
2. Enter a production URL — start with a public song.
3. Expected: green check on **MusicRecording**, no errors, no warnings.
4. Repeat with a profile URL — expect green on **Person**.
5. Repeat with the home page (`https://gather-songs.com/`) — expect green on **WebSite** and **Organization**.

If you see warnings about missing fields (e.g. "missing field 'image'" on a song that has no cover), those are informational — not errors, and don't disqualify the page from rich-result eligibility. Errors (red) DO disqualify and warrant investigation.

### A.5 — That's the upgrade

No further steps. The new structured data is live as soon as the deploy completes; Google will pick it up on its next crawl of each page (typically hours to days). The `sitemap.xml` from v0.11.70 already advertises every page Google needs to crawl, so the JSON-LD will reach the index naturally.

---

## Path B — Fresh install (new environment, 0.11.71)

If you're standing up a brand-new gather-songs environment, follow the **full** install guide that shipped with v0.11.37 (`INSTALL_GUIDE_v0.11.37.md`) for the base setup — Supabase project, Auth provider config, storage buckets, DB migrations, env vars, Cloudflare Workers deploy. That guide has not been superseded in any of the v0.11.42 → v0.11.71 releases (no breaking changes to setup).

Then come back here for the **post-install items** specific to v0.11.71:

### B.1 — Verify env vars are set

The JSON-LD is server-rendered from the same Supabase data the rest of the app uses, so no new env vars. Just confirm the existing ones are in place:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Both used by the song detail page (`/songs/[id]`) and profile page (`/pro/[username]`) to fetch the data fed into `buildSongSchema` / `buildProfileSchema`. The home page (`buildWebsiteSchema`) doesn't read from the DB.

### B.2 — Upload `public/og-default.png` (still pending from v0.11.69)

The Organization schema (emitted on the home page) references `${SITE_URL}/og-default.png` as the brand logo. If that asset doesn't exist, the URL 404s — Google handles it gracefully by omitting the logo from any knowledge panel, but if you want the logo to appear:

1. Create a 1200×630 PNG with the Gather Songs brand mark on a dark background (matches the site's design system — deep matte black, neon cyan + violet accents).
2. Save as `public/og-default.png` in the repository root.
3. Commit and redeploy. The file is served by Next.js at `/og-default.png` (no special config needed).

This is the SAME asset OG and Twitter card share previews reference (per v0.11.69). One file, three consumers: OG, Twitter, schema.org Organization.logo.

### B.3 — Run the verification from Path A.4

The same three curl + Rich Results Test checks from Path A apply for fresh installs.

---

## What's NOT in this release

| Item | Status |
|---|---|
| `SearchAction` on the WebSite schema | Deferred — there's no sitewide search yet; declaring one Google can't find triggers a Rich Results warning. When global search ships, this is where it goes. |
| `MusicGroup` (for bands) vs `Person` | Deferred — profile model doesn't yet distinguish bands from individuals. All profiles are `Person`. |
| `MusicComposition` for `lyrics_only` songs | Deferred — `MusicRecording` is what we emit for every song. Revisit if rich-results coverage for `lyrics_only` becomes important. |
| hreflang alternates | Deferred to v0.11.72 (conditional on a product decision about whether the platform serves non-Israeli users). |
| Per-song dynamic OG images | Deferred to v0.11.73+ — own brief. |

---

## Rollback (if needed)

If anything goes wrong, the JSON-LD layer is isolated and reversible:

1. Revert `src/app/page.tsx` to the pre-0.11.71 version (removes the home-page `<JsonLd>`).
2. Revert `src/app/songs/[id]/page.tsx` and `src/app/pro/[username]/page.tsx` similarly.
3. Optional: delete `src/c/seo/JsonLd.tsx` and the three new builders from `src/lib/seo.ts` (or leave them in place — they're dead code if unreferenced, no production impact).
4. Rebuild and redeploy.

No DB to migrate back, no storage policies to roll back, no env-var to remove. The structured data simply disappears from the pages; the v0.11.70 sitemap, robots.txt, and `<head>` metadata all continue to work normally.

---

## Common issues

**Q: `curl /songs/<id> | grep ld+json` returns 0.**
A: The song is probably private (`is_public=false`). The privacy gate in `buildSongSchema` returns `null` for private songs, and the page conditionally renders `<JsonLd>`. To verify, try a song you know is public. If it's still 0, confirm the deploy went through (`grep -c ld+json` on the home page should always return 1).

**Q: The Rich Results Test shows a warning "missing field 'image'".**
A: Informational only. The song has no `cover_url`, so we deliberately omit the `image` field rather than emit an empty string. The page is still eligible for rich results.

**Q: The Rich Results Test errors with "missing ratingValue" on a song.**
A: This should NOT happen — `buildSongSchema` only emits `aggregateRating` when `rating_count > 0`. If you see this, file a bug with the song UUID; it's probably a data-shape mismatch (e.g. `rating_count > 0` but `average_rating` is null in the DB, which suggests the trigger from m012 didn't run).

**Q: Hebrew characters look mangled in the JSON-LD.**
A: They shouldn't — `JSON.stringify` handles UTF-8 transparently and `dangerouslySetInnerHTML` doesn't re-encode. If you see broken Hebrew, confirm your terminal is UTF-8 (`echo $LANG` should include `UTF-8`). The bytes-on-the-wire are correct; it's a display issue.
