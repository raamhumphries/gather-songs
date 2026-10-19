import Link from 'next/link'
import { Play, Volume2, Plus, Layers } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { formatAbsoluteDateIL } from '@/lib/utils'
import { localePath } from '@/lib/seo'
import { listenHref, type ListenItem, type SongSourceKind } from '@/lib/songPage'

/**
 * src/c/sng/page/SongVersionsPanel.tsx  (v0.11.92; versions v0.11.93)
 *
 * The "ways to listen / versions" column. Every choice is a plain link
 * (`?v=<item>&s=<source>`), so it works without JavaScript and survives
 * a share; the page then plays only that item's chosen source.
 *
 *   - One item (no versions yet): one card per source of the song —
 *     uploaded file, Suno, YouTube, Spotify (the v0.11.92 behaviour).
 *   - Several items (m021 + versions added): one card per version
 *     ("the original" first when the song's own media can be heard);
 *     the chosen card lists its sources as chips when it has more
 *     than one.
 *
 * Phones: the cards sit in one row that scrolls sideways.
 * Owner: "Manage versions" and "Add a file or link".
 */

interface SongVersionsPanelProps {
  songId: string
  items: ListenItem[]
  selectedItemId: string | null
  selectedSource: SongSourceKind | null
  isOwner: boolean
  locale: LocaleCode
  t: (key: string) => string
}

const cardClass = (on: boolean) =>
  `flex items-center gap-3 rounded-2xl p-3 min-w-[200px] transition-colors border ${
    on ? 'bg-cyan-400/10 border-cyan-400/50' : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.07]'
  }`

function PlayDot({ on }: { on: boolean }) {
  return (
    <span
      className={`flex-none w-11 h-11 rounded-full flex items-center justify-center ${on ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-white'}`}
      aria-hidden="true"
    >
      {on ? <Volume2 className="w-4 h-4" /> : <Play className="w-4 h-4" />}
    </span>
  )
}

export function SongVersionsPanel({ songId, items, selectedItemId, selectedSource, isOwner, locale, t }: SongVersionsPanelProps) {
  const single = items.length <= 1
  const only = single ? items[0] ?? null : null
  if (single && (only?.sources.length ?? 0) === 0 && !isOwner) return null

  const href = (itemId: string, source?: SongSourceKind | null) => localePath(listenHref(songId, itemId, source), locale)
  const itemTitle = (item: ListenItem) => item.title ?? t('songpage.original_title')
  const itemMeta = (item: ListenItem) =>
    [t(`songpage.kind_${item.kind}`), item.recordedOn ? formatAbsoluteDateIL(item.recordedOn, locale) : null]
      .filter(Boolean)
      .join(' · ')

  return (
    <aside aria-labelledby="song-versions-heading" className="space-y-3 min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="song-versions-heading" className="text-lg font-bold text-white">
          {single ? t('songpage.versions_heading') : t('songpage.versions_heading_many')}
        </h2>
        {!single && <span className="text-xs text-white/60">{t('songpage.versions_count_many').replace('{n}', String(items.length))}</span>}
        {single && only && only.sources.length > 1 && (
          <span className="text-xs text-white/60">{t('songpage.versions_count').replace('{n}', String(only.sources.length))}</span>
        )}
      </div>

      {single && only && only.sources.length > 0 && (
        <ul className="flex lg:flex-col gap-2 overflow-x-auto pb-1 -mx-1 px-1 lg:overflow-visible">
          {only.sources.map((source) => {
            const on = source.kind === selectedSource
            return (
              <li key={source.kind} className={`flex-none lg:flex-auto ${on ? 'order-first lg:order-none' : ''}`}>
                <Link
                  href={href(only.id, source.kind)}
                  scroll={false}
                  aria-current={on ? 'true' : undefined}
                  data-testid={`song-source-${source.kind}`}
                  className={cardClass(on)}
                >
                  <PlayDot on={on} />
                  <span className="flex flex-col min-w-0">
                    <span className="font-semibold text-white">{t(`songpage.source_${source.kind}`)}</span>
                    <span className="text-xs text-white/65">
                      {on ? t('songpage.source_selected') : t(`songpage.source_${source.kind}_meta`)}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {!single && (
        <ol className="flex lg:flex-col gap-2 overflow-x-auto pb-1 -mx-1 px-1 lg:overflow-visible">
          {items.map((item) => {
            const on = item.id === selectedItemId
            return (
              // Phones: the chosen card leads the sideways row so it's in view.
              <li key={item.id} className={`flex-none lg:flex-auto space-y-2 ${on ? 'order-first lg:order-none' : ''}`}>
                <Link
                  href={href(item.id)}
                  scroll={false}
                  aria-current={on ? 'true' : undefined}
                  data-testid={`song-version-${item.id}`}
                  className={cardClass(on)}
                >
                  <PlayDot on={on} />
                  <span className="flex flex-col min-w-0">
                    <span className="font-semibold text-white truncate">{itemTitle(item)}</span>
                    <span className="text-xs text-white/65">
                      {item.sources.length === 0 ? t('songpage.version_no_media') : on ? t('songpage.source_selected') : itemMeta(item)}
                    </span>
                  </span>
                </Link>
                {on && item.sources.length > 1 && (
                  <div className="flex flex-wrap gap-1.5 ps-2" role="group" aria-label={t('songpage.version_sources_aria')}>
                    {item.sources.map((source) => {
                      const sourceOn = source.kind === selectedSource
                      return (
                        <Link
                          key={source.kind}
                          href={href(item.id, source.kind)}
                          scroll={false}
                          aria-current={sourceOn ? 'true' : undefined}
                          className={`min-h-[32px] px-3 inline-flex items-center rounded-full text-xs transition-colors ${
                            sourceOn ? 'bg-cyan-400/20 text-white font-semibold' : 'bg-white/[0.06] text-white/70 hover:text-white'
                          }`}
                        >
                          {t(`songpage.source_${source.kind}`)}
                        </Link>
                      )
                    })}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}

      {isOwner && (
        <div className="space-y-2">
          <Link
            href={localePath(`/songs/${songId}/versions`, locale)}
            className="flex items-center justify-center gap-2 min-h-[44px] rounded-2xl bg-white/[0.06] text-sm text-white/85 hover:bg-white/10 transition-colors"
          >
            <Layers className="w-4 h-4" aria-hidden="true" />
            {t('songpage.manage_versions')}
          </Link>
          <Link
            href={localePath(`/songs/${songId}/edit`, locale)}
            className="flex items-center justify-center gap-2 min-h-[44px] rounded-2xl border border-dashed border-white/20 text-sm text-white/70 hover:text-white hover:border-white/35 transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            {t('songpage.add_source')}
          </Link>
        </div>
      )}
    </aside>
  )
}
