/**
 * src/test/landing-composition.render.test.tsx  (v0.11.86)
 *
 * First React rendering test in the project (closes the v0.11.84
 * deferred item "React-component test infrastructure"). Renders the
 * real `<LandingComposition>` server component with
 * `@testing-library/react` and asserts its tile contract:
 *
 *   - 8 tiles, each a link to one of the expected routes.
 *   - 6 primary tiles carry an H2, 2 secondary tiles an H3.
 *   - One H1 (the brand) — heading hierarchy stays H1 → H2 → H3.
 *   - English locale prefixes every href with `/en`.
 *
 * # How a server component is rendered here
 *
 * `LandingComposition` is an async function component that calls
 * `getServerT()` (reads the request cookie — unavailable in Vitest).
 * We mock `@/i18n/serverT` so `t()` returns the raw key, `await` the
 * component to get its JSX tree, and hand that tree to `render()`.
 * The mock also keeps the `server-only` import inside serverT.ts from
 * ever loading.
 *
 * The pure-text contract in `landing-i18n-keys.test.ts` still guards
 * the CSV side; this file guards the rendered structure.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import type { LocaleCode } from '@/i18n/config'

const serverLocale = vi.hoisted(() => ({ current: 'he' as LocaleCode }))

vi.mock('@/i18n/serverT', () => ({
  getServerT: async () => ({
    locale: serverLocale.current,
    t: (key: string) => key,
  }),
}))

import { LandingComposition } from '@/c/home/LandingComposition'

const PRIMARY_ROUTES = ['/map', '/net', '/songs/new', '/write', '/songs', '/deals']
const SECONDARY_ROUTES = ['/about', '/contact']

async function renderLanding(locale: LocaleCode) {
  serverLocale.current = locale
  render(await LandingComposition())
}

describe('<LandingComposition> render (v0.11.86)', () => {
  beforeEach(() => {
    serverLocale.current = 'he'
  })

  it('renders exactly 8 tile links pointing at the expected routes (Hebrew)', async () => {
    await renderLanding('he')
    const hrefs = screen.getAllByRole('link').map(a => a.getAttribute('href'))
    expect(hrefs).toHaveLength(8)
    expect([...hrefs].sort()).toEqual([...PRIMARY_ROUTES, ...SECONDARY_ROUTES].sort())
  })

  it('prefixes every tile href with /en for the English locale', async () => {
    await renderLanding('en')
    const hrefs = screen.getAllByRole('link').map(a => a.getAttribute('href'))
    expect([...hrefs].sort()).toEqual(
      [...PRIMARY_ROUTES, ...SECONDARY_ROUTES].map(r => `/en${r}`).sort(),
    )
  })

  it('has one H1 (the brand), six H2 primary tiles and two H3 secondary tiles', async () => {
    await renderLanding('he')
    const h1 = screen.getAllByRole('heading', { level: 1 })
    expect(h1).toHaveLength(1)
    expect(h1[0].textContent).toBe('landing.hero_brand')
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(6)
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(2)
  })

  it('places H2 headings in primary-route tiles and H3 in secondary-route tiles', async () => {
    await renderLanding('he')
    for (const link of screen.getAllByRole('link')) {
      const href = link.getAttribute('href') ?? ''
      const level = SECONDARY_ROUTES.includes(href) ? 3 : 2
      expect(
        within(link).getAllByRole('heading', { level }),
        `tile ${href} should carry an H${level}`,
      ).toHaveLength(1)
    }
  })

  it('gives every tile a hover-reveal detail paragraph', async () => {
    const { container } = render(await LandingComposition())
    expect(container.querySelectorAll('.landing-tile')).toHaveLength(8)
    for (const tile of container.querySelectorAll('.landing-tile')) {
      expect(tile.querySelector('.landing-tile-detail')).not.toBeNull()
    }
  })
})
