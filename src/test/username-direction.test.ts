/**
 * src/test/username-direction.test.ts  (v0.11.108 — §0.11.108-A)
 *
 * A Latin "@username" inside a Hebrew (RTL) line is reordered by the
 * bidi algorithm and shows as "username@". Every place that renders
 * `@{…username}` must wrap it in an element with `dir="ltr"` (which
 * also isolates it). Static check over src/ (.tsx), so a new one can't
 * slip in. OG images (rendered by satori, not a browser) are exempt.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'

const SRC = path.resolve(__dirname, '..')

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) return name === 'test' ? [] : tsxFiles(full)
    return full.endsWith('.tsx') && !full.includes('opengraph-image') ? [full] : []
  })
}

describe('"@username" is rendered left-to-right', () => {
  it('every @{…username} sits in an element with dir="ltr" on the same line', () => {
    const offenders: string[] = []
    for (const file of tsxFiles(SRC)) {
      readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
        if (/@\{[^}]*username[^}]*\}/.test(line) && !/dir="ltr"/.test(line)) {
          offenders.push(`${path.relative(SRC, file)}:${i + 1}: ${line.trim()}`)
        }
      })
    }
    expect(offenders).toEqual([])
  })
})
