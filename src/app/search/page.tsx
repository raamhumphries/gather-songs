import type { Metadata } from 'next'
import { Search } from 'lucide-react'
import { createClient } from '@/lib/sb/server'
import { getServerT } from '@/i18n/serverT'
import { buildPageMetadata, localePath } from '@/lib/seo'
import { searchSite, sanitizeSearchTerm, SEARCH_PAGE_LIMIT, EMPTY_SEARCH } from '@/lib/search'
import { SearchResultList } from '@/c/search/SearchResultList'

/**
 * src/app/search/page.tsx  (v0.11.87)
 *
 * Full results page for site-wide search — `/search?q=…` (and
 * `/en/search?q=…` via the middleware rewrite). It is the target of
 * the Navbar dialog's "see all results" link and of the JSON-LD
 * `SearchAction` on the home page (`buildWebsiteSchema()`).
 *
 * Works without JavaScript: the search box is a plain GET form.
 *
 * `noindex` — result pages are query-driven near-duplicates of /songs
 * and /net; letting crawlers index every `?q=` would dilute those
 * pages (same reasoning as the /songs filter canonical, v0.11.69).
 */

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.search.title'),
    description: t('meta.search.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/search',
    locale,
    noindex: true,
  })
}

export default async function SearchPage({ searchParams }: PageProps) {
  const params = await searchParams
  const rawQ = Array.isArray(params.q) ? params.q[0] : params.q
  const term = sanitizeSearchTerm(rawQ)

  const [{ t, locale }, supabase] = await Promise.all([getServerT(), createClient()])
  const results = term ? await searchSite(supabase, term, SEARCH_PAGE_LIMIT) : EMPTY_SEARCH
  const total = results.songs.length + results.creators.length

  return (
    <div className="container mx-auto px-4 py-8 max-w-3xl">
      <h1 className="text-3xl font-bold text-white mb-2">{t('search.page_title')}</h1>
      <p className="text-white/50 mb-6">{t('search.page_prompt')}</p>

      <form action={localePath('/search', locale)} method="get" role="search" className="flex gap-2 mb-8">
        <label htmlFor="search-page-q" className="sr-only">{t('search.input_label')}</label>
        <div className="relative flex-1">
          <Search
            className="absolute top-1/2 -translate-y-1/2 w-4 h-4"
            style={{ insetInlineStart: '12px', color: 'var(--text-muted)' }}
            aria-hidden="true"
          />
          <input
            id="search-page-q"
            type="search"
            name="q"
            defaultValue={typeof rawQ === 'string' ? rawQ : ''}
            placeholder={t('search.placeholder')}
            maxLength={128}
            className="input-glass ps-10 w-full"
          />
        </div>
        <button type="submit" className="btn-cyan text-sm px-5 rounded-xl">
          {t('search.submit')}
        </button>
      </form>

      {term && (
        <p className="text-sm mb-4" style={{ color: 'var(--text-secondary)' }} role="status">
          {total > 0
            ? `${t('search.page_results_for').replace('{term}', term)} — ${t('search.results_count').replace('{count}', String(total))}`
            : t('search.no_results').replace('{term}', term)}
        </p>
      )}

      {!term && typeof rawQ === 'string' && rawQ.trim() !== '' && (
        <p className="text-sm mb-4" style={{ color: 'var(--text-muted)' }} role="status">
          {t('search.min_length')}
        </p>
      )}

      {results.failed && (
        <p className="text-sm mb-4" style={{ color: '#FF6B6B' }} role="alert">
          {t('search.error')}
        </p>
      )}

      {total > 0 && (
        <div className="glass rounded-2xl p-4">
          <SearchResultList
            results={results}
            locale={locale}
            headingLevel={2}
            labels={{
              songs: t('search.section_songs'),
              creators: t('search.section_creators'),
              byCreator: t('search.by_creator'),
            }}
          />
        </div>
      )}
    </div>
  )
}
