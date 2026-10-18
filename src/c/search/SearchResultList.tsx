import Link from 'next/link'
import { Music2, User as UserIcon, MapPin } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import type { SearchResults } from '@/lib/search'

/**
 * src/c/search/SearchResultList.tsx  (v0.11.87)
 *
 * Presentational list of search hits — two sections, songs then
 * creators. No hooks and no `'use client'`, so the same component is
 * rendered by the server `/search` page and by the client
 * `<NavSearch>` dialog. Labels arrive pre-translated as props (the
 * server page has `getServerT()`, the dialog has `useTranslation()`).
 *
 * Headings: the page passes `headingLevel={2}` (under its H1); the
 * dialog passes 3 (under its H2 dialog title) — keeps the outline
 * valid in both places.
 *
 * Links are locale-aware via `localePath()` (Convention #20).
 *
 * v0.11.88 — when a hit came in through a tag (song tag or creator
 * expertise), the tag is shown as a small `#tag` chip so it's clear why
 * a result whose title / name doesn't contain the term is listed.
 */

function TagChip({ tag }: { tag: string }) {
  return (
    <span
      className="inline-block px-1.5 py-px rounded-md text-[10px] font-semibold"
      style={{ background: 'var(--cyan-dim)', color: 'var(--cyan)' }}
    >
      #{tag}
    </span>
  )
}

export interface SearchResultLabels {
  songs: string
  creators: string
  /** Contains `{name}`. */
  byCreator: string
}

interface SearchResultListProps {
  results: SearchResults
  locale: LocaleCode
  labels: SearchResultLabels
  headingLevel: 2 | 3
  /** Called when a result link is followed — the dialog closes itself. */
  onNavigate?: () => void
}

export function SearchResultList({
  results,
  locale,
  labels,
  headingLevel,
  onNavigate,
}: SearchResultListProps) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  const { songs, creators } = results

  return (
    <div className="space-y-5">
      {songs.length > 0 && (
        <section>
          <Heading className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
            {labels.songs}
          </Heading>
          <ul className="space-y-1">
            {songs.map(song => {
              const ownerName = song.owner?.display_name || song.owner?.username
              return (
                <li key={song.id}>
                  <Link
                    href={localePath(`/songs/${song.id}`, locale)}
                    onClick={onNavigate}
                    className="flex items-center gap-3 px-3 py-2 rounded-xl transition-colors hover:bg-white/5 focus-visible:bg-white/5"
                  >
                    {song.cover_url ? (
                      <img src={song.cover_url} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                    ) : (
                      <span
                        className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
                        style={{ background: 'var(--cyan-dim)', border: '1px solid rgba(0,229,255,0.25)' }}
                        aria-hidden="true"
                      >
                        <Music2 className="w-4 h-4" style={{ color: 'var(--cyan)' }} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                        {song.title}
                      </span>
                      {(ownerName || song.genre || song.matched_tag) && (
                        <span className="flex items-center gap-2 text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                          <span className="truncate">
                            {ownerName && labels.byCreator.replace('{name}', ownerName)}
                            {ownerName && song.genre && ' · '}
                            {song.genre}
                          </span>
                          {song.matched_tag && <TagChip tag={song.matched_tag} />}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {creators.length > 0 && (
        <section>
          <Heading className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>
            {labels.creators}
          </Heading>
          <ul className="space-y-1">
            {creators.map(creator => (
              <li key={creator.id}>
                <Link
                  href={localePath(`/pro/${creator.username}`, locale)}
                  onClick={onNavigate}
                  className="flex items-center gap-3 px-3 py-2 rounded-xl transition-colors hover:bg-white/5 focus-visible:bg-white/5"
                >
                  {creator.avatar_url ? (
                    <img src={creator.avatar_url} alt="" className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                  ) : (
                    <span
                      className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ background: 'var(--violet-dim)', border: '1px solid rgba(168,85,247,0.25)' }}
                      aria-hidden="true"
                    >
                      <UserIcon className="w-4 h-4" style={{ color: 'var(--violet)' }} />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                      {creator.display_name || creator.username}
                    </span>
                    <span className="flex items-center gap-2 text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                      <span dir="ltr">@{creator.username}</span>
                      {creator.city && (
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="w-2.5 h-2.5" aria-hidden="true" />
                          {creator.city}
                        </span>
                      )}
                      {creator.matched_tag && <TagChip tag={creator.matched_tag} />}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
