#!/usr/bin/env node
/**
 * scripts/build-translations.mjs
 *
 * Reads `src/i18n/translations.csv` (the human-edited source of truth)
 * and writes `src/i18n/translations.generated.ts` (a TypeScript module
 * that exports the CSV content as a plain string literal).
 *
 * Why this exists (v0.11.55):
 *
 *   v0.11.54 read the CSV at runtime via `fs.readFileSync(process.cwd() +
 *   '/src/i18n/translations.csv', 'utf-8')`. That worked in `next dev`
 *   and on Vercel Node — but FAILED SILENTLY on Cloudflare Workers via
 *   OpenNext, which is the platform this project actually deploys to.
 *   On Workers, `process.cwd()` returns `/` and the source-tree CSV is
 *   NOT on the runtime filesystem; the `nodejs_compat` flag exposes
 *   `node:fs` as an API but doesn't auto-bundle arbitrary asset files.
 *   The loader's defensive `try/catch` swallowed the ENOENT, returned
 *   empty dictionaries, and every `t()` call fell through to the
 *   raw-key fallback — so production users saw `nav.discover_songs`
 *   instead of `גלה שירים`. The optimistic comment in the v0.11.54
 *   `load.ts` that claimed OpenNext would bundle the file was wrong.
 *
 *   This script removes the runtime dependency on the filesystem
 *   entirely. The CSV content is embedded into the JS bundle as a
 *   string literal at build time, so it ships on any platform that
 *   runs JavaScript — Vercel, Cloudflare Workers, Netlify, Node, Bun,
 *   Deno. No platform-specific config needed.
 *
 * How it runs:
 *
 *   `npm run build:i18n`        — explicit one-shot
 *   `npm run build`             — auto-runs via the `prebuild` hook
 *   `npm run dev`               — auto-runs via the `predev` hook
 *
 *   Translators edit `src/i18n/translations.csv` as before — that's
 *   still the source of truth. The generated file is overwritten on
 *   every build; if anyone ever hand-edits the .generated.ts file
 *   their changes will be clobbered on the next build.
 *
 * Why we commit the generated file (instead of .gitignore'ing it):
 *
 *   - A fresh `git clone && npm run build` works without surprises.
 *   - A deploy pipeline that calls `next build` directly (without
 *     `npm run build`) still gets up-to-date translations as long as
 *     the developer ran `npm run build:i18n` before committing.
 *   - The file is small (~2 KB) and changes only when translations
 *     change — diffs are clean and reviewable.
 *
 * Why we don't import the CSV directly via `?raw` or a webpack rule:
 *
 *   - Turbopack (Next dev) and webpack (Next build) need different
 *     configuration to support raw text imports of arbitrary files,
 *     and that config interacts with OpenNext's own bundler pass in
 *     subtle ways. A separate codegen step has zero coupling to the
 *     bundler and works the same way in every toolchain.
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '..')
const CSV_PATH = path.join(REPO_ROOT, 'src', 'i18n', 'translations.csv')
const OUT_PATH = path.join(REPO_ROOT, 'src', 'i18n', 'translations.generated.ts')

function main() {
  if (!fs.existsSync(CSV_PATH)) {
    console.error(`[build-translations] CSV not found at ${CSV_PATH}`)
    process.exit(1)
  }

  // Read as a Buffer so we can detect a UTF-8 BOM byte-for-byte. We
  // intentionally do NOT strip the BOM here — the embedded string still
  // contains the BOM as character U+FEFF at position 0, and the runtime
  // parser already strips it (parseCsv.ts line 26). Keeping the BOM in
  // the literal also documents the encoding intent.
  const csvBuf = fs.readFileSync(CSV_PATH)
  const csvText = csvBuf.toString('utf-8')

  // Sanity check: the file must be valid UTF-8 and contain at least
  // the header row. If a translator accidentally saved as Windows-1252
  // we'll see the Hebrew bytes as U+FFFD replacement characters here
  // and we want to fail loudly rather than ship a broken bundle.
  if (csvText.includes('\uFFFD')) {
    console.error(
      `[build-translations] CSV at ${CSV_PATH} contains U+FFFD replacement chars — ` +
      `it was probably saved in the wrong encoding (e.g. "CSV (Comma delimited)" ` +
      `instead of "CSV UTF-8" from Excel). Re-save it as UTF-8 and try again.`
    )
    process.exit(2)
  }
  if (!csvText.includes('key,')) {
    console.error(
      `[build-translations] CSV at ${CSV_PATH} doesn't look like a valid header ` +
      `row (expected to start with "key,..."). Check the file.`
    )
    process.exit(3)
  }

  // Escape the CSV content for safe embedding inside a JavaScript
  // template literal:
  //   - backslash → escaped backslash (must run first)
  //   - backtick → escaped backtick (`)
  //   - ${ → escaped (otherwise treated as a template interpolation)
  // We leave actual newlines as-is — they are legal inside a template
  // literal and preserving them keeps line numbers in the generated
  // file aligned with the CSV for easier debugging.
  const escaped = csvText
    .replaceAll('\\', '\\\\')
    .replaceAll('`', '\\`')
    .replaceAll('${', '\\${')

  const banner = [
    '// AUTO-GENERATED FILE — DO NOT EDIT BY HAND.',
    '//',
    '// Source of truth: src/i18n/translations.csv',
    '// Regenerate:      npm run build:i18n',
    '//',
    '// Generated at:    ' + new Date().toISOString(),
    '// Source size:     ' + csvBuf.length + ' bytes',
    '// Source SHA-256:  ' + sha256(csvBuf),
    '//',
    '// This file embeds the CSV content as a string literal so the runtime',
    '// loader (src/i18n/load.ts) does not need to read from the filesystem.',
    '// That makes the i18n system work on Cloudflare Workers, Vercel,',
    '// Netlify, Node, Bun, and Deno without any platform-specific tweaks.',
    '',
    '/* eslint-disable */',
    '',
    'export const TRANSLATIONS_CSV: string = `',
  ].join('\n')

  const output = banner + escaped + '`\n'

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true })
  fs.writeFileSync(OUT_PATH, output, 'utf-8')
  console.log(
    `[build-translations] Wrote ${OUT_PATH} (${output.length} bytes ` +
    `from ${csvBuf.length}-byte source).`
  )
}

function sha256(buf) {
  // Lazy require so module load stays fast on the hot path; we only
  // need this for the generated-file banner.
  return require_('node:crypto').createHash('sha256').update(buf).digest('hex')
}

function require_(name) {
  // Tiny shim — node ESM doesn't have `require` available by default.
  // We could `import('node:crypto')` but that's async; this script is
  // intentionally synchronous to keep `prebuild` simple.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return (globalThis.process?.getBuiltinModule?.(name)) ??
    // Fall back to dynamic require via module URL (Node 20+)
    eval('require')(name)
}

main()
