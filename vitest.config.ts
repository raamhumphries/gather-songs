/**
 * vitest.config.ts (v0.11.77)
 *
 * Vitest scaffold for the gather-songs project. The test scope is
 * deliberately narrow at this stage — we're laying groundwork for a
 * test discipline, not chasing coverage numbers.
 *
 * What's tested today (v0.11.77):
 *   - Migration idempotency (`src/test/migration-idempotency.test.ts`)
 *     — every file under `db/m*.sql` is inspected to make sure it uses
 *     idempotent SQL constructs (CREATE OR REPLACE, IF NOT EXISTS,
 *     DROP ... IF EXISTS, etc.) per project convention #4.
 *   - Locale-path helper (`src/test/locale-path.test.ts`)
 *     — pure-function coverage on `localePath()` from `src/lib/seo.ts`,
 *     including the v0.11.77 EN-button-bug regression vector.
 *
 * What's STUBBED (`it.skip`) at this stage:
 *   - `profile-trigger.test.ts` — wants a live Supabase test project
 *     (or a comprehensive PostgREST mock) to verify the `handle_new_user`
 *     trigger seeds BOTH `profiles` AND `profile_private` rows.
 *   - `rls-isolation.test.ts` — wants a live Supabase test project for
 *     cross-user policy enforcement. Mock would have to model every
 *     RLS policy in m001-m018 to be meaningful.
 *
 * Both stubs are documented as Open Issues in `.ai-context.md` and
 * should be the first work for whoever wires a dev Supabase project.
 *
 * Why Vitest (not Jest):
 *   - Native ESM support — our app code is ESM-first via Next.js 15.
 *   - Native TypeScript — no Babel transform layer.
 *   - Vite-based; the same toolchain Next.js's `npm run dev` uses
 *     internally for client bundling.
 *   - Faster startup than Jest in our size class.
 *
 * Test environment: `happy-dom`. Lighter and faster than jsdom for our
 * needs; everything we test today is pure-function or filesystem-based,
 * and the future component tests don't need browser features beyond
 * what happy-dom covers (DOM + basic events).
 */
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'happy-dom',
    globals: true,
    include: ['src/test/**/*.test.ts', 'src/test/**/*.test.tsx'],
    setupFiles: ['./src/test/setup.ts'],
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
