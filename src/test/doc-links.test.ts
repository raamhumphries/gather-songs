/**
 * src/test/doc-links.test.ts  (v0.11.152 — DOC-1)
 *
 * Every relative Markdown link in the project's documentation points at a
 * file that exists.
 *
 * WHY THIS IS A TEST AND NOT A SCRIPT IN A CONVENTION.
 * Convention #23 step 9 carried a Python snippet for this, and the snippet
 * never worked: its pattern `\]\((\.?\.?/[\w/-]+\.md)` excludes `.` from the
 * path, so `../../CONTINUATION_PROMPT_v0.11.141.md` — the exact shape of the
 * 55 links this release repaired — never matched. Run against the tree that
 * had all 55 broken, it reported zero. A check nobody runs is bad; a check
 * that runs and always passes is worse, because it is quoted as evidence.
 *
 * As a test it runs in `npm test`, which QA-2 (v0.11.151) runs on every Pull
 * Request — so a release that re-breaks these links fails before merge.
 *
 * WHAT IT CHECKS
 *   - Relative links (`./x`, `../x`, bare `x/y.md`) in tracked `.md` files
 *     under `docs/`, `specs/` and the repository root.
 *   - Resolution is CASE-SENSITIVE and against git's index, not the file
 *     system: the owner's machine is Windows (case-insensitive), GitHub and
 *     the Linux CI runner are not. A link that works locally and 404s on
 *     GitHub is the bug this guards against.
 *
 * WHAT IT DOES NOT CHECK
 *   - `http(s)://` links — reaching the network from a test is slow and
 *     flaky, and a dead external link is not this project's bug.
 *   - `#anchors`, whether alone or on a path: a heading's slug depends on the
 *     renderer, and GitHub's Hebrew slugs are not reproducible here.
 *   - Untracked files — if git does not have it, GitHub does not serve it.
 *
 * ONE GOTCHA, because it cost a confused minute: this resolves against
 * git's INDEX, so a file you have just moved but not yet `git add`ed
 * reads as missing and the test fails. That is correct — the index is
 * what gets pushed — but it means that during a release which moves docs
 * (Convention #23 step 6 archives a guide every time), you stage first
 * and run the test second.
 */
import { describe, it, expect } from 'vitest'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join, posix, dirname } from 'node:path'

const ROOT = join(__dirname, '..', '..')

/** Every path git tracks, as git spells it (forward slashes, real case). */
function trackedPaths(): Set<string> {
  const out = execFileSync('git', ['ls-files', '-z'], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  })
  return new Set(out.split('\0').filter(Boolean))
}

/** The documentation files whose links we police. */
function docFiles(tracked: Set<string>): string[] {
  return [...tracked].filter(
    (p) =>
      p.endsWith('.md') &&
      (p.startsWith('docs/') || p.startsWith('specs/') || !p.includes('/')),
  )
}

/**
 * Links written as `[text](target)`, minus the ones we deliberately skip.
 * The path part is everything up to `#` or whitespace — including dots, which
 * is what the old snippet got wrong.
 */
const LINK = /\]\(\s*([^)\s#]+)/g

function linksIn(text: string): string[] {
  // Fenced code blocks hold examples, not live links.
  const body = text.replace(/```[\s\S]*?```/g, '')
  return [...body.matchAll(LINK)]
    .map((m) => m[1])
    .filter(
      (t) =>
        !/^[a-z][a-z0-9+.-]*:/i.test(t) && // http:, mailto:, etc.
        !t.startsWith('#') &&
        !t.startsWith('/'), // site-absolute, not a repo path
    )
}

describe('documentation links resolve', () => {
  const tracked = trackedPaths()
  const files = docFiles(tracked)

  it('finds the documentation to check (guards against an empty pass)', () => {
    // If this ever drops to nothing — a renamed folder, a broken `git ls-files`
    // — every assertion below would pass vacuously. That is the failure mode
    // the old Python snippet had.
    expect(files.length).toBeGreaterThan(100)
    expect(files).toContain('docs/changelog/INDEX.md')
    expect(files).toContain('specs/stage-1.md')
  })

  it('every relative link points at a tracked file, case included', () => {
    const broken: string[] = []
    let checked = 0

    for (const file of files) {
      const text = readFileSync(join(ROOT, file), 'utf8')
      for (const target of linksIn(text)) {
        checked++
        // A directory link ("docs/operator-tasks/") is fine if anything is in it.
        const resolved = posix.normalize(
          posix.join(dirname(file) === '.' ? '' : dirname(file), target),
        )
        const clean = resolved.replace(/\/$/, '')
        const ok =
          tracked.has(clean) ||
          [...tracked].some((p) => p.startsWith(clean + '/'))
        if (!ok) broken.push(`${file} → ${target}`)
      }
    }

    // Enough links that a regex that matches nothing cannot pass this.
    expect(checked).toBeGreaterThan(400)
    expect(broken).toEqual([])
  })

  it('the shape the old snippet missed is actually matched', () => {
    // The 55 links this release repaired looked like this. Locking the
    // pattern against the regression that made the old check useless.
    expect(linksIn('see [handoff](../../CONTINUATION_PROMPT_v0.11.141.md)')).toEqual([
      '../../CONTINUATION_PROMPT_v0.11.141.md',
    ])
    expect(linksIn('[a](./docs/x.md) [b](x/y.md) [c](https://e.com) [d](#h)')).toEqual([
      './docs/x.md',
      'x/y.md',
    ])
    expect(linksIn('[e](./a.md#section)')).toEqual(['./a.md'])
  })
})
