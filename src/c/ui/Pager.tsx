import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { localePath } from '@/lib/seo'
import { pageQuery } from '@/lib/listQuery'

/**
 * Pager — "previous / page X of Y / next" under a server-filtered list
 * (v0.11.138, /songs and /net). Plain links: the server reads the page,
 * so it works without JavaScript and every page has its own URL. Renders
 * nothing when everything fits on one page.
 *
 * In RTL "previous" sits on the right (start) and "next" on the left
 * (end) — the flex row follows the page direction; the chevrons flip
 * with `rtl:` so they point the way the row reads.
 */
export function Pager({
  basePath,
  params,
  page,
  totalPages,
  locale,
  labels,
}: {
  basePath: string
  params: Record<string, string | string[] | undefined>
  page: number
  totalPages: number
  locale: 'he' | 'en'
  labels: { nav: string; previous: string; next: string; pageOf: string }
}) {
  if (totalPages <= 1) return null
  const href = (p: number) => localePath(`${basePath}${pageQuery(params, p)}`, locale)
  const status = labels.pageOf.replace('{page}', String(page)).replace('{total}', String(totalPages))
  const linkClass = 'btn-ghost inline-flex items-center gap-1.5 text-sm px-3 py-1.5'
  const offClass = 'inline-flex items-center gap-1.5 text-sm px-3 py-1.5 text-white/30 cursor-default'

  return (
    <nav aria-label={labels.nav} className="mt-8 flex items-center justify-center gap-4">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={linkClass} scroll>
          <ChevronRight className="w-4 h-4 ltr:rotate-180" aria-hidden="true" />
          {labels.previous}
        </Link>
      ) : (
        <span className={offClass} aria-disabled="true">
          <ChevronRight className="w-4 h-4 ltr:rotate-180" aria-hidden="true" />
          {labels.previous}
        </span>
      )}
      <span className="text-sm text-white/60" aria-current="page">{status}</span>
      {page < totalPages ? (
        <Link href={href(page + 1)} rel="next" className={linkClass} scroll>
          {labels.next}
          <ChevronLeft className="w-4 h-4 ltr:rotate-180" aria-hidden="true" />
        </Link>
      ) : (
        <span className={offClass} aria-disabled="true">
          {labels.next}
          <ChevronLeft className="w-4 h-4 ltr:rotate-180" aria-hidden="true" />
        </span>
      )}
    </nav>
  )
}
