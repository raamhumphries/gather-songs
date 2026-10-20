import Link from 'next/link'
import { Play, Volume2, Plus, Layers, ArrowLeftRight } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { formatAbsoluteDateIL } from '@/lib/utils'
import { localePath } from '@/lib/seo'
import { journeyOrder, listenHref, type ListenItem, type SongSourceKind, type VersionsView } from '@/lib/songPage'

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
 *   - "The song's journey" (S-3, v0.11.94, `?view=journey`): the same
 *     cards on a vertical timeline, oldest first — the original at its
 *     upload date, versions at their recording dates.
 *
 *   - "Compare versions" (S-4, v0.11.99): a link to the A/B compare
 *     page, only when the page passes `compareHref` (two items with
 *     uploaded files — the switch can't time YouTube / Spotify / Suno).
 *
 * Phones: the cards sit in one row that scrolls sideways (list view).
 * Owner: "Manage versions" and "Add a file or link".
 */

interface SongVersionsPanelProps {
  songId: string
  items: ListenItem[]
  selectedItemId: string | null
  selectedSource: SongSourceKind | null
  isOwner: boolean
  view: VersionsView
  /** The song's upload date — where the original sits on the journey. */
  originalDate: string
  locale: LocaleCode
  t: (key: string) => string
  /** S-4 (v0.11.99): the compare page, when two items have uploaded files. */
  compareHref?: string | null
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

export function SongVersionsPanel({ songId, items, selectedItemId, selectedSource, isOwner, view, originalDate, locale, t, compareHref = null }: SongVersionsPanelProps) {
  const single = items.length <= 1
  const only = single ? items[0] ?? null : null
  if (single && (only?.sources.length ?? 0) === 0 && !isOwner) return null

  const journey = view === 'journey' && !single
  const href = (itemId: string, source?: SongSourceKind | null, v: VersionsView = journey ? 'journey' : 'list') =>
    localePath(listenHref(songId, itemId, source, v), locale)
  const itemTitle = (item: ListenItem) => item.title ?? t('songpage.original_title')
  const itemMeta = (item: ListenItem) =>
    [t(`songpage.kind_${item.kind}`), item.recordedOn ? formatAbsoluteDateIL(item.recordedOn, locale) : null]
      .filter(Boolean)
      .join(' · ')

  const versionCard = (item: ListenItem, on: boolean) => (
    <>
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
    </>
  )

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

      {!single && (
        <div role="group" aria-label={t('songpage.view_aria')} className="flex gap-1 p-1 rounded-xl bg-white/[0.05] w-fit">
          {(['list', 'journey'] as const).map((v) => {
            const on = (v === 'journey') === journey
            return (
              <Link
                key={v}
                href={href(selectedItemId ?? items[0].id, null, v)}
                scroll={false}
                aria-current={on ? 'true' : undefined}
                className={`min-h-[36px] px-3 inline-flex items-center rounded-lg text-sm transition-colors ${
                  on ? 'bg-cyan-400/15 text-white font-semibold' : 'text-white/65 hover:text-white'
                }`}
              >
                {t(`songpage.view_${v}`)}
              </Link>
            )
          })}
        </div>
      )}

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

      {!single && !journey && (
        <ol className="flex lg:flex-col gap-2 overflow-x-auto pb-1 -mx-1 px-1 lg:overflow-visible">
          {items.map((item) => {
            const on = item.id === selectedItemId
            return (
              // Phones: the chosen card leads the sideways row so it's in view.
              <li key={item.id} className={`flex-none lg:flex-auto space-y-2 ${on ? 'order-first lg:order-none' : ''}`}>
                {versionCard(item, on)}
              </li>
            )
          })}
        </ol>
      )}

      {journey && (
        <ol className="relative space-y-3 ps-6" data-testid="song-journey">
          <span aria-hidden="true" className="absolute top-2 bottom-2 start-[7px] w-0.5 bg-cyan-400/25" />
          {journeyOrder(items, originalDate).map(({ item, date }) => {
            const on = item.id === selectedItemId
            return (
              <li key={item.id} className="relative space-y-2">
                <span
                  aria-hidden="true"
                  className={`absolute -start-6 top-5 w-4 h-4 rounded-full border-2 border-cyan-400 ${on ? 'bg-cyan-400 shadow-[0_0_0_5px_rgba(34,211,238,0.18)]' : 'bg-slate-950'}`}
                />
                <p className="text-xs text-white/60">
                  {date ? formatAbsoluteDateIL(date, locale) : t('songpage.journey_no_date')}
                </p>
                {versionCard(item, on)}
              </li>
            )
          })}
        </ol>
      )}

      {compareHref && (
        <Link
          href={localePath(compareHref, locale)}
          data-testid="song-compare-entry"
          className="flex items-center gap-3 min-h-[44px] rounded-2xl p-3 bg-cyan-400/[0.07] border border-cyan-400/30 hover:bg-cyan-400/[0.12] transition-colors"
        >
          <span aria-hidden="true" className="flex-none w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center">
            <ArrowLeftRight className="w-4 h-4" />
          </span>
          <span className="flex flex-col min-w-0">
            <span className="font-semibold text-white">{t('compare.entry')}</span>
            <span className="text-xs text-white/65">{t('compare.entry_hint')}</span>
          </span>
        </Link>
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
