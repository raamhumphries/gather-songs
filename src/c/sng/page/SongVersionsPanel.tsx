import Link from 'next/link'
import { Play, Volume2, Plus } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import type { SongSource, SongSourceKind } from '@/lib/songPage'

/**
 * src/c/sng/page/SongVersionsPanel.tsx  (v0.11.92 — song page redesign)
 *
 * The "versions" column. Until real versions exist (0.11.93 — needs a
 * migration), each way to hear the song is one card: the uploaded file,
 * Suno, YouTube, Spotify. A card is a plain link to `?v=<kind>`, so the
 * choice works without JavaScript and survives a share; the page then
 * renders only that source in the player.
 *
 * Phones: the cards sit in one row that scrolls sideways (design "A").
 * Owner: a link to the edit page to add another way to listen.
 */

interface SongVersionsPanelProps {
  songId: string
  sources: SongSource[]
  selected: SongSourceKind | null
  isOwner: boolean
  locale: LocaleCode
  t: (key: string) => string
}

export function SongVersionsPanel({ songId, sources, selected, isOwner, locale, t }: SongVersionsPanelProps) {
  if (sources.length === 0 && !isOwner) return null

  return (
    <aside aria-labelledby="song-versions-heading" className="space-y-3 min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="song-versions-heading" className="text-lg font-bold text-white">{t('songpage.versions_heading')}</h2>
        {sources.length > 1 && (
          <span className="text-xs text-white/60">{t('songpage.versions_count').replace('{n}', String(sources.length))}</span>
        )}
      </div>

      {sources.length > 0 && (
        <ul className="flex lg:flex-col gap-2 overflow-x-auto pb-1 -mx-1 px-1 lg:overflow-visible">
          {sources.map((source) => {
            const isSelected = source.kind === selected
            return (
              <li key={source.kind} className="flex-none lg:flex-auto">
                <Link
                  href={localePath(`/songs/${songId}?v=${source.kind}`, locale)}
                  scroll={false}
                  aria-current={isSelected ? 'true' : undefined}
                  data-testid={`song-source-${source.kind}`}
                  className={`flex items-center gap-3 rounded-2xl p-3 min-w-[200px] transition-colors border ${
                    isSelected
                      ? 'bg-cyan-400/10 border-cyan-400/50'
                      : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.07]'
                  }`}
                >
                  <span
                    className={`flex-none w-11 h-11 rounded-full flex items-center justify-center ${
                      isSelected ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-white'
                    }`}
                    aria-hidden="true"
                  >
                    {isSelected ? <Volume2 className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </span>
                  <span className="flex flex-col min-w-0">
                    <span className="font-semibold text-white">{t(`songpage.source_${source.kind}`)}</span>
                    <span className="text-xs text-white/65">
                      {isSelected ? t('songpage.source_selected') : t(`songpage.source_${source.kind}_meta`)}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {isOwner && (
        <div className="space-y-2">
          <Link
            href={localePath(`/songs/${songId}/edit`, locale)}
            className="flex items-center justify-center gap-2 min-h-[44px] rounded-2xl border border-dashed border-white/20 text-sm text-white/70 hover:text-white hover:border-white/35 transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('songpage.add_source')}
          </Link>
          <p className="text-xs text-white/55 leading-relaxed">{t('songpage.versions_soon')}</p>
        </div>
      )}
    </aside>
  )
}
