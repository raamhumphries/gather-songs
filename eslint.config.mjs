import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

// v0.11.139 (QA-1) — Next.js 16 removed `next lint`; this is the flat config
// from the Next 16 docs (node_modules/next/dist/docs/01-app/03-api-reference/
// 05-config/03-eslint.md). Run with `npm run lint` — it must report 0 errors.
// Each rule changed below says why; see docs/conventions/core.md #28.
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // `_name` = deliberately unused (a required parameter, a test stub).
      '@typescript-eslint/no-unused-vars': ['warn', {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      }],
      // A performance hint (one extra render), not a bug. The project syncs
      // props into state in an effect on purpose (Convention #3), and reads
      // localStorage after mount so the first render matches the server's.
      // Kept visible as a warning; new code should prefer deriving the value.
      'react-hooks/set-state-in-effect': 'warn',
      // `next/image` needs an image optimizer — on Cloudflare Workers Free
      // there is none (it would be a paid Images binding). Song covers are
      // generated data: URIs and avatars are already shrunk on upload
      // (IMG-1), so a plain <img> is the intended element.
      '@next/next/no-img-element': 'off',
    },
  },
  {
    // The map works — Convention #27: its code is not changed for lint.
    // Its findings stay visible as warnings, never errors.
    files: ['src/c/map/**'],
    rules: {
      'react-hooks/static-components': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/refs': 'warn',
    },
    linterOptions: { reportUnusedDisableDirectives: 'off' },
  },
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Build output of OpenNext / wrangler, and generated files:
    '.open-next/**',
    '.wrangler/**',
    'cloudflare-env.d.ts',
    'src/i18n/translations.generated.ts',
  ]),
])
