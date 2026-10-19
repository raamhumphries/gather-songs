import Link from 'next/link'
import { PenLine, SlidersHorizontal } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import { personName, type LyricsSourceSong, type LyricsVersionItem } from '@/lib/lyricsSource'

/**
 * src/c/sng/page/LyricsSource.tsx  (v0.11.95 — m023, OT-10)
 *
 * Writers and producers on one song page:
 *   - `LyricsCredit` — on a version of someone's lyrics: "Lyrics: <writer>
 *     · from <song>", linking to both. Shown under the player and above
 *     the lyrics in the lyrics tab.
 *   - `LyricsVersionsCard` — on the lyrics song: the public versions
 *     other members made from these lyrics. Hidden when there are none.
 * Server components (no hooks); nothing renders before m023 runs.
 */

interface Common {
  locale: LocaleCode
  t: (key: string) => string
}

export function LyricsCredit({ source, locale, t }: Common & { source: LyricsSourceSong }) {
  const writer = personName(source.writer, t('songpage.lyrics_writer_fallback'))
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-white/75">
      <PenLine className="w-4 h-4 text-cyan-300 flex-shrink-0" aria-hidden="true" />
      <span>{t('songpage.lyrics_by')}</span>
      {source.writer?.username ? (
        <Link href={localePath(`/pro/${source.writer.username}`, locale)} className="text-cyan-300 hover:underline">
          {writer}
        </Link>
      ) : (
        <span>{writer}</span>
      )}
      <span aria-hidden="true">·</span>
      <span>{t('songpage.lyrics_from')}</span>
      <Link href={localePath(`/songs/${source.id}`, locale)} className="text-cyan-300 hover:underline">
        {source.title}
      </Link>
    </p>
  )
}

export function LyricsVersionsCard({ items, locale, t }: Common & { items: LyricsVersionItem[] }) {
  if (items.length === 0) return null
  return (
    <section aria-labelledby="lyrics-versions-heading" className="glass rounded-2xl p-5 space-y-3">
      <h2 id="lyrics-versions-heading" className="flex items-center gap-2 text-base font-semibold text-white">
        <SlidersHorizontal className="w-4 h-4 text-cyan-300" aria-hidden="true" />
        {t('songpage.lyrics_versions_heading')}
      </h2>
      <p className="text-xs text-white/60">{t('songpage.lyrics_versions_help')}</p>
      <ul className="space-y-1.5">
        {items.map((v) => (
          <li key={v.id}>
            <Link
              href={localePath(`/songs/${v.id}`, locale)}
              className="flex items-center justify-between gap-3 rounded-xl px-3 min-h-[44px] bg-white/[0.04] hover:bg-white/[0.08] transition-colors"
            >
              <span className="text-sm text-white truncate">{v.title}</span>
              <span className="text-xs text-white/60 flex-shrink-0">{personName(v.maker, '')}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
