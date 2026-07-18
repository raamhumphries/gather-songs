# Project Structure

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.**
>
> ⚠️ **Historical accuracy note**: some folder names below (e.g. `profile/`) reflect the project's earlier structure. Current folders under `src/app/` use the shorter names (`pro/`, `sng/` under `src/c/`, etc.). See [component-map.md](../operational/component-map.md) for the current mapping. Convention #22 preserves this historical record rather than editing it.

---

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
