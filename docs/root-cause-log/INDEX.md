# 🧠 Root-Cause Log — INDEX

> One-liner per documented incident, reverse chronological order.
> Full case studies (reproducer + fix + lesson) live in
> [entries.md](./entries.md) — search for the tag (e.g. `§0.11.78-A`)
> in that file to jump to the full text.
>
> **Naming convention**: every documented bug gets a `§0.11.NN-X` tag,
> where `NN` is the release the bug surfaced in and `X` is a letter
> within that release (A / B / C for multiple incidents in one
> release). Tags are stable — a comment saying "see §0.11.78-A"
> always points to the same entry regardless of file reorganizations.
>
> **Historical entries** (pre-0.11.60 hotfixes for 0.11.18, 0.11.25,
> 0.11.26, 0.11.32, 0.11.34) live in
> [../changelog/archived/historical-hotfixes.md](../changelog/archived/historical-hotfixes.md)
> per Convention #22.
>
> _Extracted from `.ai-context.md` during v0.11.82 docs reorg._

---

## Quick-reference table (newest first)

| Tag | One-line summary |
|---|---|
| §0.11.155-A | A migration rewrote `handle_new_user()` to change one line and dropped the handler that keeps a failed profile insert from rolling back the signup — while its header said everything else was unchanged. Eleven releases. Restored by `m038` / OT-29 |
| §0.11.147-A | Any signed-in member could read and list every suggestion attachment — on private songs, on deleted suggestions, orphans included. The bucket's read policy was `auth.uid() IS NOT NULL`, looser than the row it belongs to; the UI never showed it because it only asked for allowed files. m035 makes the policy repeat the row's rule (Convention #32) |
| `§0.11.146-A` | **The reset link worked and nobody was listening** — v0.11.144 routed recovery from `/auth/callback` by `redirectType` alone, but Supabase returned the session in the URL **fragment**, which no server route can see; the reader was signed in on the home page with no new-password screen. Now three signals: `redirectType`, a one-hour cookie, and a client watcher on the fragment + `PASSWORD_RECOVERY` |
| `§0.11.145-A` | **The dashboard's "הצעות שנשלחו" card opened `/mine`** — the count was `song_suggestions.author_id` = me (suggestions on OTHER people's songs), the link was the member's own songs, so the page could never hold one; the missing page `/sugg` was built and a test pins the card's href |
| `§0.11.144-A` | **The password-reset email linked to a Supabase JSON error page** — `redirect_to` carried `?next=`, which the Redirect URLs allow list matches and rejects, so Supabase fell back to a Site URL stored without `https://` and the browser resolved it against the Supabase host |
| `§0.11.144-B` | **And nothing could reset a password anyway** — `updateUser` appeared nowhere; the recovery link signed the reader in on `/dash` with the forgotten password still in force. New `/auth/reset-password`, reached from the callback via `redirectType === 'recovery'` |
| `§0.11.143-C` | **Two operator statuses were stale and were repeated to the operator as fact** — OT-1 (email) said "not confirmed done" while 4 members had confirmed by clicking a real link; OT-2 claimed one Google account while `auth.identities` showed 7 (Convention #30) |
| `§0.11.143-A` | **Any member could write their own 5-star review average** — `GRANT UPDATE ON profiles` is table-wide and `profiles_update_own` only checks whose row it is; fixed with column-level grants (m034), which also closed the unconstrained `username` |
| `§0.11.143-B` | 5 tests passed in CI and failed on Windows — `hebrew-copy.test.ts` stripped a block with `\n}\n`, which never matches CRLF, so the legacy-alias list was searched as if it were live copy |
| `§0.11.140-A` | (caught before release) the /songs order toggle dropped the visit's `?mix=` — `useSearchParams` hadn't seen the `replaceState` yet; `withLiveMix` reads the address bar |
| `§0.11.139-A` | No lint ran from v0.11.112 to v0.11.138 — Next 16 removed `next lint` and there was no flat config; restored with 0 errors (Convention #28) |
| `§0.11.138-B` | The /songs search box rendered the page and added a history entry per letter and could drop letters; filter chips were declared inside the render — debounced `router.replace`, chips at module level |
| `§0.11.138-A` | /songs and /net showed only the newest 48 / 60, counts were the page size, /net's role filter dropped people past 1,000 (ids sent back in `.in`), unknown enum values emptied /songs — paging + inner joins |
| `§0.11.136-A` | ~8% of Worker requests failed on the 10 ms CPU limit (bot probes, link-preview images, some pages) — `worker.ts` answers probes with a 404 and edge-caches previews (15 min) and guest pages (60 s) |
| `§0.11.125-A` | The contract-types "?" dialog opened inside its `.glass` card — `backdrop-filter` makes the card the box `fixed` children are placed in; now a portal to `<body>` |
| `§0.11.122-B` | The map's filter panel was covered by the map's other overlays — now the filters own the map while open (phone sheet / desktop panel inside the map) |
| `§0.11.122-A` | Every glass surface turned see-through since Next 16 — Lightning CSS kept only the last of `backdrop-filter` / `-webkit-backdrop-filter`; prefixed first now |
| `§0.11.119-A` | Role names stayed in Hebrew on English pages — the map list and popup, partner-search cards and filter chips didn't localize the stored value |
| `§0.11.117-A` | Partner search (`/net`) could not be filtered on a phone — the filters were desktop-only; now a "סינון" bottom sheet |
| `§0.11.112-B` | The Cloudflare build stopped because Next.js 15 reached its end of support (2026-10-21) — upgraded to Next.js 16 |
| `§0.11.112-A` | English pages rendered in Hebrew on Cloudflare (the middleware runs twice there) — the locale now travels on the request with a marker |
| `§0.11.110-A` | The same contract letter meant different agreements on the song card and in the /deals guide — one list of clear names now (K-0) |
| `§0.11.109-A` | When no song could play (YouTube blocked / offline), the player skipped round the queue forever — now it stops after one lap with a message |
| `§0.11.108-B` | Listening mode from a creator's profile played everyone's songs — creator-only listening mode on the profile; the song page's link goes there (reported) |
| `§0.11.108-A` | "@username" showed as "username@" on Hebrew pages (inbox header, /net cards) — now an LTR span, with a static test over src/ |
| `§0.11.107-B` | On phones the songwriting editor was ~100px wide — a fixed 240px drafts sidebar beside it; now stacked below `md` |
| `§0.11.107-A` | Songwriting drafts: a button inside a button, list roles that hid the buttons — now `<ul>/<li>` with sibling open / delete buttons, with a test |
| `§0.11.106-A` | Four more internal links ignored the language — inbox profile link, map "join", guest "+ team", attachment sign-in; template-literal hrefs the v0.11.104 grep missed; now `localePath`, with a test |
| `§0.11.104-A` | The sign-up "terms of use" link always opened the Hebrew page — a raw `<a href="/tos">`; now `localePath('/tos', locale)` + `rel="noopener noreferrer"`, with a test |
| `§0.11.103-A` | A stray "$" before the manual-entry help in "set my location" — `${t(…)}` in JSX text renders the `$`; now `{t(…)}`, with a test |
| `§0.11.98-B` | Map results "vanished" after filtering — filter changes never moved the map (0.11.42), so matches outside the view were off-screen; now re-frames only when none is visible |
| `§0.11.98-A` | Base map vanished in "pick a point" mode — React rewrote the Leaflet container's `className`, wiping `leaflet-container` / `basemap-invert`; the changing class moved to a wrapper |
| `§0.11.95-C` | Links saved that never played (YouTube Shorts / embedding disabled, Spotify short & /intl-he/, Suno share links) — one "will it play" check in every form + YouTube oEmbed check; parsers accept the same shapes |
| `§0.11.95-B` | Song page player: duration stuck at "--:--" (metadata loaded before hydration) and fractional seconds ("0:2.200753") — read state on mount; `formatDuration` floors |
| `§0.11.95-A` | Upload form saved songs without audio / tags silently and left an orphaned cover when the insert failed — failures reported + listed with a link; cover removed (U-5b) |
| `§0.11.94-A` | Non-words / literal translations in the Hebrew UI (63 strings, 28 slash-imperatives, 6 role names); role names are data → aliases + optional m022; guard test |
| `§0.11.93-A` | (design note) Version audio reuses `song_files` rows, so the existing storage read policy covers it — no storage changes in m021 |
| `§0.11.92-A` | Song with an uploaded file AND a YouTube link never offered the file — SongPlayer hid native audio when YouTube was set; the song page now lists sources and plays the chosen one (`?v=`) |
| `§0.11.91-A` | Song play counter never moved — `songs.play_count` had no writer and listeners can't UPDATE others' songs; m020 adds a SECURITY DEFINER `record_song_play` (OT-7) |
| `§0.11.90-B` | Creator reviews list stayed at "(0)" after publishing — `useState(initialReviews)` ignored the refreshed server data; resynced via useEffect |
| `§0.11.90-C` | Map filter panel covered by legend / location buttons on phones — equal z-index, later DOM wins; panel raised while open |
| `§0.11.90-A` | GitHub Actions deploy failed on every push since ≥ v0.11.77 (wrangler-action default 3.90.0 can't read wrangler.jsonc); production was deployed by Workers Builds all along — workflow made manual-only |
| `§0.11.89-A` | Ratings never updated averages/counts (creators + songs): stats triggers lacked SECURITY DEFINER, owner-only RLS filtered their UPDATE silently — fixed by m019 + static test (Convention #25) |
| `§0.11.89-B` | Creator map showed "API KEY REQUIRED": CARTO keyless tiles became a 200 placeholder — switched to keyless OSM + provider list + failover |
| `§0.11.85-A` | Email verification appeared broken because no external SMTP was configured; Supabase's built-in dev SMTP is 4/hour and lands in spam. |
| `§0.11.78-A` | Listening Mode play/pause stuck-spinner had two state-leak paths + a brittle UI that amplified them. |
| `§0.11.77-A` | Server Action + `router.push` inside React 19's `startTransition(asyncFn)` is unreliable on Cloudflare Workers via OpenNext for cross-locale navigation. |
| `§0.11.74-A` | RLS `USING (true)` is unsafe on tables with mixed-sensitivity columns. |
| `§0.11.74-B` | `.rpc()` calls under `supabase-js` typed clients inherit the same TS2345-narrowing issue as `.update / .insert / .upsert` (see Convention #1). |
| `§0.11.73-A` | Next.js `opengraph-image.tsx` File Convention output is REPLACED, not merged, by any explicit `openGraph.images` on the page. |
| `§0.11.73-B` | `next/og`'s `FontOptions.data` type is narrowed to `ArrayBuffer \| Buffer` (not `Uint8Array`). |
| `§0.11.72-A` | Next.js App Router does NOT support `i18n` config in `next.config.js` — locale routing must be middleware-driven. |
| `§0.11.69-A` | Next.js does NOT deep-merge `openGraph` / `twitter` / `robots` across layouts + pages — they're REPLACED, not merged. |
| `§0.11.67-A` | `returnTo` query parameter is an open-redirect attack surface if not sanitised at read + write + validate again. |
| `§0.11.59-A` | Next.js `metadata.title.template` does NOT apply to `og:` / `twitter:` metadata — those need explicit brand-suffixed titles. |

---

## How to search

- **By tag**: open [entries.md](./entries.md), search for the tag
  string (e.g. `§0.11.78-A`). The tag appears in the H2 heading of
  the full entry.

- **By symptom**: `grep` entries.md for the symptom string. Case
  studies include reproducer descriptions rich in the symptom
  vocabulary, so a search for "stuck spinner" or "open-redirect" or
  "canonical URL" finds the relevant entry.

- **By file touched**: `grep` for the file name (e.g.
  `ListeningMode.tsx` or `middleware.ts`) — entries mention the
  files they diagnose.

## How to add a new root-cause entry

When you fix a non-trivial bug or hit a documented pitfall that
future work should avoid:

1. Pick the next unused letter for the current release (A if none
   yet exist, else B, C, …).
2. Add a new `## §0.11.NN-X — <one-line summary>` header at the TOP
   of [entries.md](./entries.md) (newest first).
3. Write the WHY, the WHAT, the reproducer, the fix, and the lesson
   for future readers.
4. Add a row at the top of the table above.
5. Reference the tag in the release's changelog entry so the
   incident-to-release mapping is clear.
