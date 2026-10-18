'use client'

// ============================================================
// NavSearch (v0.11.87) — site-wide search from the Navbar.
//
// A magnifier button that opens a search dialog: type → after a
// short debounce, `searchSite()` (src/lib/search.ts) queries songs and
// creators in parallel through the browser Supabase client, and up to
// SEARCH_PREVIEW_LIMIT hits per section are listed. Enter (form
// submit) or "see all results" goes to the full `/search?q=…` page.
//
// Dialog mechanics mirror AuthModal: FocusTrap, Escape closes,
// backdrop click closes, background scroll locked while open, focus
// returns to the trigger on close.
//
// Stale-response guard: every query gets a sequence number; a
// response is applied only if it is still the latest one, so a slow
// "ab" response can never overwrite the results for "abc".
// ============================================================

import { useState, useEffect, useMemo, useRef, useId } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import FocusTrap from 'focus-trap-react'
import { Search, X, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { searchSite, sanitizeSearchTerm, EMPTY_SEARCH, type SearchResults } from '@/lib/search'
import { SearchResultList } from './SearchResultList'

/** Wait this long after the last keystroke before querying. */
export const SEARCH_DEBOUNCE_MS = 250

type Status = 'idle' | 'loading' | 'done' | 'error'

export function NavSearch() {
  const { t, locale } = useTranslation()
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResults>(EMPTY_SEARCH)
  const [status, setStatus] = useState<Status>('idle')
  const requestSeq = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const baseId = useId()
  const titleId = `${baseId}-title`
  const inputId = `${baseId}-input`
  const statusId = `${baseId}-status`

  const term = sanitizeSearchTerm(query)
  const total = results.songs.length + results.creators.length

  // Debounced search. Runs only while the dialog is open.
  useEffect(() => {
    if (!open) return
    if (!term) {
      requestSeq.current++
      setResults(EMPTY_SEARCH)
      setStatus('idle')
      return
    }
    setStatus('loading')
    const requestId = ++requestSeq.current
    const timer = setTimeout(async () => {
      try {
        const res = await searchSite(supabase, term)
        if (requestId !== requestSeq.current) return
        setResults(res)
        setStatus(res.failed && res.songs.length + res.creators.length === 0 ? 'error' : 'done')
      } catch {
        if (requestId !== requestSeq.current) return
        setResults(EMPTY_SEARCH)
        setStatus('error')
      }
    }, SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [term, open, supabase])

  // Background scroll lock + Escape while open. FocusTrap also closes
  // on Escape; the window listener is the fallback AuthModal uses too.
  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  function close() {
    setOpen(false)
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!term) return
    close()
    router.push(`${localePath('/search', locale)}?q=${encodeURIComponent(term)}`)
  }

  // One live-region sentence describing the current state.
  let statusText = ''
  if (query.trim() !== '' && !term) statusText = t('search.min_length')
  else if (status === 'loading') statusText = t('search.loading')
  else if (status === 'error') statusText = t('search.error')
  else if (status === 'done') {
    statusText = total > 0
      ? t('search.results_count').replace('{count}', String(total))
      : t('search.no_results').replace('{term}', term)
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label={t('nav.search_open')}
        title={t('nav.search_open')}
        className="p-2 rounded-lg transition-colors hover:bg-white/5"
        style={{ color: 'var(--text-secondary)' }}
      >
        <Search className="w-5 h-5" aria-hidden="true" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm" aria-hidden="true" />
          <FocusTrap
            focusTrapOptions={{
              escapeDeactivates: () => { close(); return true },
              allowOutsideClick: true,
              initialFocus: () => inputRef.current ?? false,
            }}
          >
            {/* Click outside the panel (on this full-screen layer) closes. */}
            <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-20" onClick={close}>
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                className="w-full max-w-lg animate-fade-in"
                style={{
                  background: 'rgba(10, 10, 18, 0.97)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '20px',
                  boxShadow: '0 24px 80px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.07)',
                }}
                onClick={e => e.stopPropagation()}
              >
                <div className="flex items-center justify-between px-5 pt-4">
                  <h2 id={titleId} className="font-bold text-base" style={{ color: 'var(--text-primary)' }}>
                    {t('search.dialog_label')}
                  </h2>
                  <button
                    type="button"
                    onClick={close}
                    aria-label={t('search.close')}
                    className="p-2 rounded-lg transition-colors hover:bg-white/5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <X className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                <form role="search" onSubmit={handleSubmit} className="px-5 pt-2 pb-3">
                  <label htmlFor={inputId} className="sr-only">{t('search.input_label')}</label>
                  <div className="relative">
                    <Search
                      className="absolute top-1/2 -translate-y-1/2 w-4 h-4"
                      style={{ insetInlineStart: '12px', color: 'var(--text-muted)' }}
                      aria-hidden="true"
                    />
                    <input
                      ref={inputRef}
                      id={inputId}
                      type="search"
                      value={query}
                      onChange={e => setQuery(e.target.value)}
                      placeholder={t('search.placeholder')}
                      autoComplete="off"
                      maxLength={128}
                      aria-describedby={statusId}
                      className="input-glass ps-10 pe-10 w-full"
                    />
                    {status === 'loading' && (
                      <Loader2
                        className="absolute top-1/2 -translate-y-1/2 w-4 h-4 animate-spin"
                        style={{ insetInlineEnd: '12px', color: 'var(--text-muted)' }}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                </form>

                <p
                  id={statusId}
                  role="status"
                  aria-live="polite"
                  className="px-5 text-xs min-h-[1rem]"
                  style={{ color: status === 'error' ? '#FF6B6B' : 'var(--text-muted)' }}
                >
                  {statusText}
                </p>

                {total > 0 && (
                  <div className="px-2 pt-3 pb-2 max-h-[60vh] overflow-y-auto">
                    <SearchResultList
                      results={results}
                      locale={locale}
                      headingLevel={3}
                      onNavigate={close}
                      labels={{
                        songs: t('search.section_songs'),
                        creators: t('search.section_creators'),
                        byCreator: t('search.by_creator'),
                      }}
                    />
                  </div>
                )}

                {term && status === 'done' && total > 0 && (
                  <div className="px-5 py-3" style={{ borderTop: '1px solid var(--border)' }}>
                    <Link
                      href={`${localePath('/search', locale)}?q=${encodeURIComponent(term)}`}
                      onClick={close}
                      className="text-sm font-semibold"
                      style={{ color: 'var(--cyan)' }}
                    >
                      {t('search.see_all')}
                    </Link>
                  </div>
                )}
                {!(term && status === 'done' && total > 0) && <div className="h-3" />}
              </div>
            </div>
          </FocusTrap>
        </>
      )}
    </>
  )
}
