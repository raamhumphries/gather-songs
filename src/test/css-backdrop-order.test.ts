/**
 * src/test/css-backdrop-order.test.ts  (v0.11.122 — §0.11.122-A)
 *
 * The CSS pipeline (Next 16 / Lightning CSS) treats `-webkit-backdrop-filter`
 * and `backdrop-filter` as one property and keeps only the last one in a
 * rule. Written unprefixed-first, the built CSS kept only the prefixed line,
 * Chrome ignored it, and every "glass" surface (the map's filter panel among
 * them) turned see-through. In every rule that has both, the prefixed one
 * must come first.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? cssFiles(p) : name.endsWith('.css') ? [p] : []
  })
}

/** The declaration blocks (`{ … }` without nested braces) of a stylesheet. */
function blocks(css: string): string[] {
  return css.replace(/\/\*[\s\S]*?\*\//g, '').match(/\{[^{}]*\}/g) ?? []
}

export function badBlocks(css: string): string[] {
  return blocks(css).filter((b) => {
    const prefixed = b.search(/-webkit-backdrop-filter\s*:/)
    const plain = b.search(/(^|[\s;{])backdrop-filter\s*:/)
    return prefixed !== -1 && plain !== -1 && plain < prefixed
  })
}

describe('backdrop-filter order', () => {
  it('flags the broken order and accepts the right one', () => {
    expect(badBlocks('.a { backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px); }')).toHaveLength(1)
    expect(badBlocks('.a { -webkit-backdrop-filter: blur(2px); backdrop-filter: blur(2px); }')).toHaveLength(0)
    expect(badBlocks('.a { backdrop-filter: blur(2px); }')).toHaveLength(0)
  })

  it('every stylesheet under src/ has the prefixed line first', () => {
    const files = cssFiles(join(process.cwd(), 'src'))
    expect(files.length).toBeGreaterThan(0)
    for (const f of files) expect({ file: f, bad: badBlocks(readFileSync(f, 'utf8')) }).toEqual({ file: f, bad: [] })
  })
})
