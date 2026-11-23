# Core Conventions (Supabase writes, hooks, prop-change effects, batched reads, log discipline, language split, Realtime, map clustering, notifications)

> These are the foundational patterns every touch of the codebase should assume. They cover the Supabase write cast, React hook hygiene, effect discipline, parallel reads, log discipline, the Hebrew UI + English code split, Realtime table registration, map marker categorisation + clustering, and the notifications surface. Read this file before any non-trivial change.

> _Extracted from `.ai-context.md` during v0.11.82 docs reorg. Numbers preserved from the original for stable cross-references._

---


## 1. Supabase writes — always `as never`

```tsx
// ✅ DO
await supabase.from('songs').update({ ... } as never).eq('id', id)
await supabase.from('messages').insert({ ... } as never)
await supabase.from('profiles').upsert({ ... } as never, { onConflict: 'id' })

// ❌ DON'T — `@supabase/supabase-js@2.49+` infers `never` and the build breaks
await supabase.from('songs').update({ title })
```
(Long-term: switch to `Database['public']['Tables'][T]['Update']` typing.)


## 2. `useRef` — always pass initial value

```tsx
// ✅ DO
const ref = useRef<HTMLDivElement>(null)
const timer = useRef<NodeJS.Timeout | null>(null)

// ❌ DON'T — React 19 removed the zero-arg overload
const timer = useRef<NodeJS.Timeout>()
```


## 3. Side effects on prop changes — `useEffect`, not `useState`

```tsx
// ✅ DO
useEffect(() => {
  if (isOpen) fetchData()
}, [isOpen, fetchData])

// ❌ DON'T — only runs on mount, won't react to prop changes
useState(() => { if (isOpen) fetchData() })
```


## 4. Promise.all for independent reads

```tsx
// ✅ DO
const [a, b, c] = await Promise.all([fetchA(), fetchB(), fetchC()])

// ❌ DON'T — sequential await adds latency
const a = await fetchA(); const b = await fetchB(); const c = await fetchC()
```


## 5. No `console.log` in production code paths

Server components stream logs to the runtime — every `console.log` becomes noise in Netlify/Vercel logs. Keep `console.error` for actual errors only.


## 6. Hebrew UI, English code

All user-facing strings in Hebrew. All identifiers (variable names, table names, file names, component names, comments) in English. The `direction: 'rtl'` flips layout globally.


## 7. Supabase Realtime — add the table to the publication

A `.channel(name).on('postgres_changes', { event, schema, table, filter }, ...)`
subscription silently no-ops if `table` isn't in `supabase_realtime`. Symptom:
works after refresh, never live. Add a migration that:
1. `ALTER TABLE public.<t> REPLICA IDENTITY FULL;`
2. Guards membership with `pg_publication_tables` and runs
   `ALTER PUBLICATION supabase_realtime ADD TABLE public.<t>;` only if missing.
See `db/m006_messages_realtime.sql` as the reference shape.


## 8. Map clustering & per-category symbology

`src/c/map/CreatorMap.tsx` is the single map. New creator categories should
extend ALL FIVE constants in lockstep — `CATEGORY_KEYWORDS`,
`CATEGORY_GRADIENT`, `CATEGORY_GLOW`, `CATEGORY_LABEL`, `CATEGORY_ICON`, plus
`CATEGORY_CLIP` and `CATEGORY_RADIUS` for the shape. A category that gets
only a color but no distinct shape is an accessibility regression — color
alone is not sufficient. `leaflet.markercluster` is imported dynamically
**after** `leaflet`, AND `window.L` must be set first because the plugin's
UMD wrapper reads `L` as a free variable (see root-cause log).

**Convention #27 (v0.11.128) — the map works: add beside it, never restructure
it.** The operator, 2026-11-02:

> _"מספר פעמים ניסיתה לעצב את המפה מחדש כדי לחסוך כמות שורות קוד אך זה יצר_
> _מלא באגים. המפה כרגע עובדת אז גם אם אתה מפצל את הקוד שים לב לא לשנות_
> _אסטרטגיה או משהו מהותי בקוד ואל תנסה ליעל אותו כדי לחסוך בשורות קוד._
> _שיתפוס כמה קבצי קוד אם צריך, לא אכפת לי העיקר שלא יהרס מה שקיים."_

- **A new map feature goes in NEW files** (a hook, a component, a pure helper)
  and reaches the existing files through the smallest possible additions: a
  prop passed through, one call, one slot. v0.11.128's details filter is the
  model: `useMapDetailFilter.ts` + `MapDetailFilters.tsx` + `mapDetails.ts`;
  `CreatorMap` / `MapFilters` got only added lines (+41 in total).
- **Never "simplify" or "optimise" existing map code to save lines**, and
  never change its strategy (the overlay rule §0.11.122-B, the re-fit rules
  §0.11.98-B, the markers rebuild, the clustering setup). More files are fine.
- **A split, when one is unavoidable, moves code verbatim** behind a behaviour
  lock written first (the C-8 / C-13 method) — no rewrites in the same change.
- **Keep identities stable**: a new filter step must return the very same
  array when it filters nothing, and hooks must expose stable callbacks — the
  markers effect and the re-fit rules depend on it.
- **Run the map's locks** (`creator-map.render`, `map-filters.render`,
  `map-page-client.render`, `map-open-call`) unchanged before and after.


## 9. Notifications surface

The `notifications` table is wired up end-to-end as of v0.11.32, and
extended to cover song interactions + creator reviews as of v0.11.42:
- A DB trigger writes a row for every interaction:
  - `m007` — incoming direct messages (`new_message`).
  - `m011` — comments/suggestions on your songs (`new_suggestion`).
  - `m012` — ratings on your songs (`new_rating`, INSERT only).
  - `m013` — reviews on your creator profile (`new_creator_review`).
- The realtime publication (`m008` for notifications; `m013` adds
  `creator_reviews` itself) streams new rows live.
- The Navbar shows numeric badges + an avatar dot driven by both
  `messages.is_read=false` and `notifications.is_read=false` counts.
  (The two overlap for new_message — by design; the messages
  badge specifically signals incoming DMs.)
- The dashboard's `DashboardClient.tsx` (`src/c/msg/`) is the canonical
  notification renderer — extend it (don't duplicate) when adding new
  notification types. Add the icon + accent to its `TYPE_ICON` /
  `TYPE_ACCENT` maps and a routing rule in `targetHref()`. If the
  routing rule needs the viewer's own username (because the click
  target is the viewer's own profile — e.g. `new_creator_review` →
  `/pro/{username}#reviews`), add the username to
  `DashboardClientProps` and thread it from the server page; do NOT
  do a client-side username lookup.
- New notification surfaces also need an INSERT pathway: either a
  dedicated DB trigger (preferred — runs as SECURITY DEFINER and
  bypasses the missing INSERT RLS policy) or a server-side action
  using the service-role client. Don't try to insert from a regular
  authenticated client — the schema has no `notifications_insert`
  policy, which is by design.
- Convention for new notification triggers (copy m011 / m012 / m013
  shape): SECURITY DEFINER, `SET search_path = public, pg_temp`,
  EXCEPTION WHEN OTHERS so a notification hiccup never blocks the
  parent write, self-action guard (commenter == owner / rater ==
  owner / reviewer == reviewee returns NEW without inserting),
  meaningful Hebrew `title` ("X חדש על Y") and informative `body`
  ({author} · {type/preview/stars}), `reference_id` set to the
  target the click should land on (song_id for song interactions,
  reviewer_id for review notifications — paired with
  `reference_type` `'song'` or `'creator_review'`).

## 28. Lint — `npm run lint` reports 0 errors (v0.11.139, QA-1)

**Why.** Next.js 16 removed `next lint`; from v0.11.112 to v0.11.138 no lint
ran at all, and real bugs piled up unseen: components declared inside other
components (rebuilt on every render, focus lost), `any` in catch blocks,
`Date.now()` during render.

**What.**
- `eslint.config.mjs` (flat config from the Next 16 docs:
  `eslint-config-next/core-web-vitals` + `/typescript`); `npm run lint` =
  `eslint .`. It must report **0 errors** before every release (audit step
  in Convention #23).
- Never declare a component inside another component — move it to module
  level, or call it as a render function (`renderX({...})`).
- A disable comment is allowed only for a false positive, with the reason
  on the line (`// eslint-disable-next-line <rule> -- why`) or right above.
- Rule decisions, each explained in the config:
  - `react-hooks/set-state-in-effect` is a **warning** — Convention #3
    (prop → state sync in an effect) and after-mount `localStorage` reads
    are deliberate. New code should prefer deriving the value.
  - `@next/next/no-img-element` is **off** — no image optimizer on Workers
    Free; covers are data URIs, uploads are shrunk (IMG-1).
  - `_name` = deliberately unused.
  - `src/c/map/**` (Convention #27): the React-compiler rules are warnings
    there and the map's code is never changed for lint.

**Check.** `npm run lint` → `0 errors`.

