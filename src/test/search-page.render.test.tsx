/**
 * src/test/search-page.render.test.tsx  (v0.11.87)
 *
 * Renders the `/search` server page (async component, awaited) with
 * the server Supabase client, `getServerT()` and `searchSite()` mocked.
 * Pins: no-JS GET form, sanitised term passed to the query with the
 * page limit, result links, empty / too-short / partial-failure states.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import type { SearchResults } from '@/lib/search'

const mocks = vi.hoisted(() => ({
  searchSite: vi.fn(),
  locale: { current: 'he' as 'he' | 'en' },
}))

vi.mock('@/lib/search', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/search')>()),
  searchSite: mocks.searchSite,
}))
vi.mock('@/lib/sb/server', () => ({ createClient: async () => ({}) }))
vi.mock('@/i18n/serverT', () => ({
  getServerT: async () => ({ t: (key: string) => key, locale: mocks.locale.current }),
}))

import SearchPage from '@/app/search/page'
import { SEARCH_PAGE_LIMIT } from '@/lib/search'

const RESULTS: SearchResults = {
  term: 'noa',
  songs: [{ id: 's1', title: 'Song One', genre: null, cover_url: null, owner: null }],
  creators: [{ id: 'p1', username: 'noa', display_name: 'Noa', avatar_url: null, city: null }],
  failed: false,
}

async function renderPage(q?: string | string[]) {
  render(await SearchPage({ searchParams: Promise.resolve(q === undefined ? {} : { q }) }))
}

describe('/search page (v0.11.87)', () => {
  beforeEach(() => {
    mocks.locale.current = 'he'
  })

  it('renders a GET search form that works without JavaScript', async () => {
    await renderPage()
    const form = screen.getByRole('search') as HTMLFormElement
    expect(form.getAttribute('action')).toBe('/search')
    expect(form.getAttribute('method')).toBe('get')
    expect((screen.getByRole('searchbox') as HTMLInputElement).name).toBe('q')
    expect(mocks.searchSite).not.toHaveBeenCalled()
  })

  it('queries with the sanitised term and the page limit, and lists results', async () => {
    mocks.searchSite.mockResolvedValue(RESULTS)
    await renderPage('  noa  ')
    expect(mocks.searchSite).toHaveBeenCalledWith(expect.anything(), 'noa', SEARCH_PAGE_LIMIT)
    expect(screen.getByRole('link', { name: /Song One/ }).getAttribute('href')).toBe('/songs/s1')
    expect(screen.getByRole('link', { name: /Noa/ }).getAttribute('href')).toBe('/pro/noa')
    expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent))
      .toEqual(['search.section_songs', 'search.section_creators'])
  })

  it('shows a #tag chip for hits that matched through a tag (v0.11.88)', async () => {
    mocks.searchSite.mockResolvedValue({
      ...RESULTS,
      songs: [{ ...RESULTS.songs[0], matched_tag: 'פופ' }],
      creators: [{ ...RESULTS.creators[0], matched_tag: 'מפיק' }],
    })
    await renderPage('noa')
    expect(screen.getByRole('link', { name: /Song One/ }).textContent).toContain('#פופ')
    expect(screen.getByRole('link', { name: /Noa/ }).textContent).toContain('#מפיק')
  })

  it('shows no chip for plain title / name hits', async () => {
    mocks.searchSite.mockResolvedValue(RESULTS)
    await renderPage('noa')
    expect(screen.getByRole('link', { name: /Song One/ }).textContent).not.toContain('#')
  })

  it('uses the first value when q is repeated', async () => {
    mocks.searchSite.mockResolvedValue(RESULTS)
    await renderPage(['first', 'second'])
    expect(mocks.searchSite).toHaveBeenCalledWith(expect.anything(), 'first', SEARCH_PAGE_LIMIT)
  })

  it('shows the min-length hint for a too-short query without searching', async () => {
    await renderPage('a')
    expect(screen.getByRole('status').textContent).toBe('search.min_length')
    expect(mocks.searchSite).not.toHaveBeenCalled()
  })

  it('shows the no-results message', async () => {
    mocks.searchSite.mockResolvedValue({ term: 'zz', songs: [], creators: [], failed: false })
    await renderPage('zz')
    expect(screen.getByRole('status').textContent).toBe('search.no_results')
  })

  it('flags a partial failure but still lists what came back', async () => {
    mocks.searchSite.mockResolvedValue({ ...RESULTS, songs: [], failed: true })
    await renderPage('noa')
    expect(screen.getByRole('alert').textContent).toBe('search.error')
    expect(screen.getByRole('link', { name: /Noa/ })).toBeTruthy()
  })

  it('posts the form to /en/search for English', async () => {
    mocks.locale.current = 'en'
    await renderPage()
    expect(screen.getByRole('search').getAttribute('action')).toBe('/en/search')
  })
})
