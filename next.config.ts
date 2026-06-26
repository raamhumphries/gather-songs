import type { NextConfig } from 'next'

/**
 * IMPORTANT NOTES FOR CLOUDFLARE DEPLOYMENT:
 *
 * 1. `images.unoptimized = true` — Cloudflare Workers don't run Next.js's
 *    built-in image-optimization service (it requires a Node.js server
 *    or Vercel infrastructure). With this flag, `next/image` serves
 *    images verbatim from the source — no transform, no on-the-fly
 *    resizing. For a real image pipeline use Cloudflare Images (paid)
 *    or Cloudflare Image Resizing — neither is needed for this project
 *    since we don't display high-resolution photo content.
 *
 * 2. `remotePatterns` is preserved — it controls which hostnames
 *    `next/image` accepts as `src`. Even with `unoptimized: true`,
 *    Next still validates the URL against this allowlist client-side.
 *
 * 3. No `experimental.runtime` setting — @opennextjs/cloudflare handles
 *    the runtime itself. Do NOT add `export const runtime = 'edge'` to
 *    any page or route file; OpenNext explicitly does NOT support the
 *    edge runtime directive.
 *
 * 4. v0.11.80 — Sentry browser-only integration. `withSentryConfig`
 *    wraps the export when the build-time env vars are present
 *    (SENTRY_AUTH_TOKEN, SENTRY_ORG, SENTRY_PROJECT). When any of
 *    them is missing — the typical local dev / preview-without-secret
 *    case — the raw config ships untouched, so dev builds are fast
 *    and source-map upload is skipped. Sentry's runtime gate
 *    (NEXT_PUBLIC_SENTRY_DSN + production env) is independent of
 *    this build-time gate; init can still happen at runtime even on
 *    a build that didn't upload source maps (you just get slightly
 *    less-readable stack traces).
 */
const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        port: '',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: 'lh3.googleusercontent.com',
      },
    ],
  },
}

// @opennextjs/cloudflare needs access to Cloudflare bindings during
// `next dev` so that getCloudflareContext() works in dev mode. This
// helper is a no-op in production builds — it just wires the dev
// adapter when NEXT_RUNTIME === 'nodejs' && process.env.NODE_ENV !== 'production'.
// Don't move this to the top of the file — it MUST run after the config
// is defined.
// eslint-disable-next-line @typescript-eslint/no-require-imports
import('@opennextjs/cloudflare').then(({ initOpenNextCloudflareForDev }) => {
  initOpenNextCloudflareForDev()
}).catch(() => {
  // Module isn't installed yet (e.g. during the first `npm install`) —
  // safe to ignore. The next dev run will pick it up.
})

// v0.11.80 — Conditional Sentry wrap.
//
// `withSentryConfig` modifies the webpack config to:
//   (a) Inject release tagging into client bundles,
//   (b) Upload source maps to Sentry after build via the CLI,
//   (c) Delete source maps from the static dir after upload so the
//       public site doesn't ship them (privacy + footprint).
//
// We gate the wrap on having all three secrets present — without them,
// the CLI would fail and break the build. The runtime Sentry.init()
// gate (in instrumentation-client.ts) is independent.
const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN
const sentryOrg = process.env.SENTRY_ORG
const sentryProject = process.env.SENTRY_PROJECT

let exportedConfig: NextConfig = nextConfig

if (sentryAuthToken && sentryOrg && sentryProject) {
  // Use require to avoid ESM/CJS interop pain in next.config.ts. The
  // @sentry/nextjs package is a normal install-time dependency, but
  // we only reach this branch when production env vars are populated.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { withSentryConfig } = require('@sentry/nextjs')
  exportedConfig = withSentryConfig(nextConfig, {
    org: sentryOrg,
    project: sentryProject,
    authToken: sentryAuthToken,

    // Don't emit a Sentry build log to stdout for every page —
    // CI output stays readable.
    silent: true,

    // Upload source maps for the CLIENT bundle only. We never
    // initialise Sentry on the server (instrumentation.ts is absent
    // by design — see instrumentation-client.ts file-level docstring),
    // so server source maps would be uploaded but never used.
    sourcemaps: {
      disable: false,
      // Delete the .map files from the static dir after upload so
      // they don't ship to browsers. Source maps in Sentry are still
      // available for stack-trace symbolication on Sentry's side.
      deleteSourcemapsAfterUpload: true,
    },

    // Hide Sentry tunnel route. Disabled — we don't have a custom
    // backend route for tunnelling Sentry events past ad blockers.
    // If browser ad blockers block sentry.io calls in the future,
    // revisit.
    tunnelRoute: undefined,

    // Skip auto-instrumentation features we don't use. These are the
    // optional client-side features that add bundle weight without
    // value here.
    disableLogger: true,

    // We have NO server-side @sentry/nextjs init — so any auto-
    // instrumentation of route handlers / server actions would just
    // ship dead code into the Worker bundle. Explicitly opt-out.
    automaticVercelMonitors: false,
  })
}

export default exportedConfig
