# Tech Stack

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.**
>
> ⚠️ **Historical accuracy note**: some rows below (e.g. "Deployment: Vercel") reflect the project's earlier state. The current deployment target is **Cloudflare Workers via OpenNext** — see [deployment.md](./deployment.md) for the authoritative current setup. Convention #22 says we split history rather than shorten it, so the old row stays as a record of what changed.

---

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 16 (App Router; 15 until v0.11.112), TypeScript, Tailwind CSS, Leaflet 1.9.4 |
| **Backend** | Supabase (PostgreSQL, Auth, Storage, Realtime) |
| **Deployment** | Vercel |
| **VCS** | GitHub |
| **Geocoding** | OpenStreetMap + Nominatim API |
| **Timestamps** (planned, R-2) | Free RFC 3161 TSA — FreeTSA primary, DigiCert fallback; only a SHA-256 hash is sent. Operator's decision 2026-11-02 — see [design/rights-record.md §6](../design/rights-record.md#6--החלטה-אישורי-זמן-חינמיים-rfc-3161) |
| **Design System** | Glassmorphic Dark Theme with Neon Accents |
