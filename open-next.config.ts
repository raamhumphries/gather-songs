/**
 * @opennextjs/cloudflare configuration.
 *
 * The default config is sufficient for our app — we don't need a custom
 * incremental cache (no ISR pages, every dynamic route is SSR), and the
 * `r2IncrementalCache` / KV cache adapters are only beneficial when you
 * have ISR or want to share a cache across regions.
 *
 * Documentation: https://opennext.js.org/cloudflare
 */
import { defineCloudflareConfig } from '@opennextjs/cloudflare'

export default defineCloudflareConfig({
  // No incremental cache configured — pages are server-rendered on each
  // request. If we ever add ISR (e.g. for the public song catalog), add
  // a KV-based cache here:
  //
  //   incrementalCache: kvIncrementalCache,
  //
  // and bind a KV namespace named NEXT_CACHE_WORKERS_KV in wrangler.jsonc.
})
