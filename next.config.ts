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

export default nextConfig
