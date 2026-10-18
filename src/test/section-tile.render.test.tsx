/**
 * src/test/section-tile.render.test.tsx  (v0.11.87 — status-board C-2)
 *
 * The landing-tile hover-reveal contract. The optional stretch left
 * open when React render tests landed in v0.11.86.
 *
 * The reveal is pure CSS: the shared `<style>` block in
 * `<LandingComposition>` hides `.landing-tile-detail` on hover-capable
 * devices until the tile is hovered OR focused-within, and always
 * shows it on touch devices (`hover: none`). happy-dom doesn't evaluate
 * media queries or `:hover`, so this file pins the two halves of the
 * contract separately:
 *
 *   1. CSS — the rules inside each `@media` block say what the
 *      contract says (parsed from the rendered `<style>` text).
 *   2. DOM — `<SectionTile>` renders the structure those selectors
 *      need: `.landing-tile` on the focusable link, the detail
 *      paragraph INSIDE it (so `:focus-within` reveals it for keyboard
 *      users), never `aria-hidden` (screen readers always get it), and
 *      the per-accent custom properties the hover rule reads.
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Map as MapIcon } from 'lucide-react'

vi.mock('@/i18n/serverT', () => ({
  getServerT: async () => ({ locale: 'he', t: (key: string) => key }),
}))

import { SectionTile } from '@/c/home/SectionTile'
import { LandingComposition } from '@/c/home/LandingComposition'

/** Body of the first `@media (<query>) { … }` block, brace-matched. */
function mediaBlock(css: string, query: string): string {
  const start = css.indexOf(`@media (${query})`)
  if (start === -1) return ''
  const open = css.indexOf('{', start)
  let depth = 0
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++
    else if (css[i] === '}' && --depth === 0) return css.slice(open + 1, i)
  }
  return ''
}

/** Declarations of the rule whose selector list contains `selector`. */
function ruleBody(block: string, selector: string): string {
  const re = /([^{}]+)\{([^{}]*)\}/g
  for (let m = re.exec(block); m; m = re.exec(block)) {
    const selectors = m[1].split(',').map(s => s.trim())
    if (selectors.includes(selector)) return m[2].replace(/\s+/g, ' ')
  }
  return ''
}

async function landingCss(): Promise<string> {
  const { container } = render(await LandingComposition())
  return container.querySelector('style')?.textContent ?? ''
}

describe('landing hover-reveal CSS contract', () => {
  it('hides the detail at rest on hover-capable devices', async () => {
    const hover = mediaBlock(await landingCss(), 'hover: hover')
    const rest = ruleBody(hover, '.landing-tile-detail')
    expect(rest).toContain('opacity: 0')
    expect(rest).toContain('max-height: 0')
    expect(rest).toContain('overflow: hidden')
  })

  it('reveals it on hover AND on keyboard focus-within', async () => {
    const hover = mediaBlock(await landingCss(), 'hover: hover')
    for (const selector of [
      '.landing-tile:hover .landing-tile-detail',
      '.landing-tile:focus-within .landing-tile-detail',
    ]) {
      const body = ruleBody(hover, selector)
      expect(body, `missing rule for ${selector}`).toContain('opacity: 1')
      expect(body).not.toContain('max-height: 0')
    }
  })

  it('always shows it on touch devices (no hover to gate on)', async () => {
    const touch = ruleBody(mediaBlock(await landingCss(), 'hover: none'), '.landing-tile-detail')
    expect(touch).toContain('opacity: 1')
    expect(touch).toContain('max-height: none')
  })

  it('drives the hover glow from the tile custom properties', async () => {
    const css = await landingCss()
    const glow = ruleBody(css, '.landing-tile:hover')
    expect(glow).toContain('var(--tile-hover-border)')
    expect(glow).toContain('var(--tile-hover-shadow)')
  })
})

describe('<SectionTile> DOM contract', () => {
  function renderTile(tone: 'primary' | 'secondary' = 'primary') {
    render(
      <SectionTile
        href="/map"
        Icon={MapIcon}
        title="Map"
        desc="Short"
        detail="Extended how-to text"
        accent="cyan"
        tone={tone}
      />,
    )
    return screen.getByRole('link')
  }

  it('puts .landing-tile on the focusable link with the detail inside it', () => {
    const link = renderTile()
    expect(link.classList.contains('landing-tile')).toBe(true)
    const detail = link.querySelector('.landing-tile-detail')
    expect(detail?.textContent).toBe('Extended how-to text')
  })

  it('never hides the detail from assistive tech', () => {
    const link = renderTile()
    const detail = link.querySelector('.landing-tile-detail')!
    expect(detail.closest('[aria-hidden="true"]')).toBeNull()
    expect(link.textContent).toContain('Extended how-to text')
  })

  it('sets the per-accent hover custom properties', () => {
    const style = renderTile().getAttribute('style') ?? ''
    expect(style).toContain('--tile-hover-border')
    expect(style).toContain('--tile-hover-shadow')
  })

  it('uses H2 for primary tiles', () => {
    renderTile('primary')
    expect(screen.getByRole('heading', { level: 2, name: 'Map' })).toBeTruthy()
  })

  it('uses H3 for secondary tiles', () => {
    renderTile('secondary')
    expect(screen.getByRole('heading', { level: 3, name: 'Map' })).toBeTruthy()
  })
})
