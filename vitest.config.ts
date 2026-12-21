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
 * THE DATABASE TESTS (updated v0.11.153 — D-6):
 *   - `rls-isolation.test.ts` and `profile-trigger.test.ts` run against a
 *     REAL Postgres, not a mock: `db/test/apply.sh` builds one on a
 *     `postgres:16` service container from the project's own SQL, and the
 *     `rls` job in `.github/workflows/ci.yml` runs them there. A mock was
 *     never an option — it would re-encode every policy in JavaScript and
 *     then test the copy.
 *   - They skip themselves when `DATABASE_URL` is unset, which is every
 *     run on the owner's machine, so `npm test` here is unaffected.
 *   - All of them are written (v0.11.153 the first three, v0.11.154 the
 *     rest): 17 run. The contract they cover is listed at the foot of
 *     `rls-isolation.test.ts`, and what they do NOT prove is §5 of
 *     `docs/design/rls-tests.md`.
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
