# Project Structure

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.**
>
> **Rewritten in v0.11.148** to match the code (the course's spec points here).
> The previous tree is kept below as history (Convention #22). Screens, URLs and
> navigation: [`specs/stage-1.md`](../../specs/stage-1.md). Every component and
> where it lives: [component-map.md](../operational/component-map.md).

---

```
gather-songs/
├── CLAUDE.md                  # Product, how to run, the workflow cycle (agent instructions)
├── FOR_COURSE_MENTOR.md       # Course requirements → this project (Hebrew)
#   (the full feature list lives in docs/project/feature-tour.md)
├── specs/                     # Course specs: product.md, stage-1.md, stage-1-checks.md
├── .claude/agents/            # code-reviewer.md — the review subagent
├── worker.ts                  # Cloudflare Worker wrapper: probe 404s + edge cache
├── src/
│   ├── middleware.ts          # Locale routing (/en), Supabase session refresh
│   ├── app/                   # Next.js App Router — one folder per URL
│   │   ├── songs/             # Feed, song page, new, edit, versions, compare, behind
│   │   ├── pro/[username]/    # Profile + edit
│   │   ├── net/  map/  deals/ # Partner search, creator map, agreements guide
│   │   ├── dash/  inbox/      # Personal area, real-time chat
│   │   ├── mine/  favs/  sugg/  write/  search/
│   │   ├── auth/              # /auth/callback, reset-password
│   │   ├── api/               # Route handlers: rights/stamp, media-check
│   │   ├── about/  contact/  tos/
│   │   ├── sitemap.ts  robots.ts
│   ├── c/                     # Components, by area
│   │   ├── auth/  dash/  deals/  home/  lay/ (Navbar)  map/  msg/
│   │   ├── net/  pro/  search/  seo/  sng/  ui/  wrt/
│   ├── lib/                   # Logic shared by pages and components
│   │   ├── sb/                # Supabase clients (browser + server)
│   │   ├── media/             # The player: drivers, source resolution
│   │   ├── covers/            # Generated song covers
│   │   ├── monitoring/        # Sentry + personal-data sanitising
│   │   ├── og/                # Share-image helpers
│   │   └── *.ts               # constants, search, listQuery, rights*, tsa, …
│   ├── i18n/                  # translations.csv (he / en) → generated TS, locale config
│   ├── t/database.ts          # Types for every table
│   └── test/                  # Vitest — logic, render, RLS, migrations
├── db/
│   ├── schema.sql             # Base schema + RLS policies
│   ├── pol.sql                # Storage bucket policies
│   └── m001_…sql … m035_…sql  # Migrations — run by the owner (docs/operator-tasks/)
├── docs/                      # project/, design/, conventions/, operational/,
│                              # operator-tasks/, changelog/, root-cause-log/ — start at INDEX.md
├── scripts/                   # build-translations, build-boundaries (map data)
├── .env.local.example         # Environment variable template
└── package.json
```

---

## History — the tree before v0.11.148

Kept as written (Convention #22). Folders like `profile/`, `contracts/`,
`(auth)/` and `c/layout/` no longer exist.

```
gather-songs/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── (auth)/            # Auth-protected routes
│   │   ├── songs/             # Song pages (list, detail, new, edit)
│   │   ├── profile/           # User profile pages
│   │   ├── map/               # Networking map page (enhanced v0.11.24)
│   │   └── contracts/         # Contracts guide page
│   ├── c/                     # Components (short alias)
│   │   ├── auth/              # AuthModal, AuthModalTrigger
│   │   ├── sng/               # Song components (SongCard, UploadSongForm, EditSongForm, etc.)
│   │   ├── map/               # Map components (NEW in v0.11.24)
│   │   │   ├── CreatorMap.tsx        # Main map component
│   │   │   ├── MapFilters.tsx        # Filter by expertise/looking_for tags
│   │   │   ├── MapSearch.tsx         # Israeli location search
│   │   │   └── SetLocationModal.tsx  # Modal for setting user location
│   │   ├── layout/            # Navbar, Footer
│   │   └── ui/                # Reusable UI components
│   ├── lib/
│   │   ├── sb/                # Supabase clients (client.ts, server.ts)
│   │   ├── constants.ts       # App-wide constants (genres, labels, tags)
│   │   └── utils.ts           # Utility functions
│   ├── t/                     # TypeScript types (short alias)
│   │   └── database.ts        # Database type definitions
│   └── styles/
│       └── globals.css        # Global styles + Tailwind directives
├── db/
│   ├── schema.sql             # Full database schema + RLS policies
│   ├── pol.sql                # Storage bucket policies
│   └── m001.sql               # Migration script (profiles trigger)
├── .env.local.example         # Environment variable template
└── package.json
```
