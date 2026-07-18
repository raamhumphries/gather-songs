# Deployment

> **Extracted from `.ai-context.md` during v0.11.82 docs reorg.**
>
> ⚠️ **Historical accuracy note**: the section below refers to Vercel; the current deployment target is **Cloudflare Workers via OpenNext**. See Convention #11 in [../conventions/deployment-domain.md](../conventions/deployment-domain.md) for the current authoritative deployment guidance. This section is preserved as history per Convention #22.

---

**Platform:** Vercel  
**Build Command:** `npm run build`  
**Output Directory:** `.next`

**Environment Variables (Production):**
```env
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJxxx...
SUPABASE_SERVICE_ROLE_KEY=eyJxxx... (server-only, optional)
```
