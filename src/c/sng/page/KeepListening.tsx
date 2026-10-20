'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Music2, Play } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import type { SongListItem } from '@/lib/songPage'

/**
 * src/c/sng/page/KeepListening.tsx  (v0.11.92 — song page redesign)
 *
 * "Keep listening": two short lists from the server — more by the same
 * creator and similar songs by others (genre, then tags). Chips switch
 * between them when both exist; one list shows alone; none → nothing.
 */

interface KeepListeningProps {
  more: SongListItem[]
  similar: SongListItem[]
  creatorName: string
  /** v0.11.108 — for the "listen to <name>'s songs" link. */
  creatorUsername: string
  /** v0.11.110 — the song's genre: "similar" opens listening mode on it. */
  genre?: string | null
}

export function KeepListening({ more, similar, creatorName, creatorUsername, genre }: KeepListeningProps) {
  const { t, locale } = useTranslation()
  const [view, setView] = useState<'more' | 'similar'>(more.length > 0 ? 'more' : 'similar')

  if (more.length === 0 && similar.length === 0) return null
  const both = more.length > 0 && similar.length > 0
  const list = view === 'more' ? more : similar

  const chip = (on: boolean) =>
    `min-h-[36px] px-3 rounded-full text-sm transition-colors ${on ? 'bg-cyan-400/15 text-white font-semibold' : 'bg-white/[0.05] text-white/65 hover:text-white'}`

  return (
    <section aria-labelledby="song-more-heading" className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="song-more-heading" className="font-bold text-white">{t('songpage.more_heading')}</h2>
        {/* v0.11.108 (§0.11.108-B) — "more by" opens listening mode with
            only this creator's songs (on their profile); "similar" opens
            it on /songs. Before, both went to /songs without opening it. */}
        {view === 'more' ? (
          <Link href={localePath(`/pro/${creatorUsername}?listen=1`, locale)} className="text-xs text-cyan-300 hover:text-cyan-100">
            {t('songpage.listen_creator').replace('{name}', creatorName)}
          </Link>
        ) : (
          <Link href={localePath(genre ? `/songs?genre=${encodeURIComponent(genre)}&listen=1` : '/songs?listen=1', locale)} className="text-xs text-cyan-300 hover:text-cyan-100">
            {t('songs.listening_mode')}
          </Link>
        )}
      </div>

      {both ? (
        <div className="flex gap-2" role="group" aria-label={t('songpage.more_heading')}>
          <button type="button" aria-pressed={view === 'more'} onClick={() => setView('more')} className={chip(view === 'more')}>
            {t('songpage.more_by').replace('{name}', creatorName)}
          </button>
          <button type="button" aria-pressed={view === 'similar'} onClick={() => setView('similar')} className={chip(view === 'similar')}>
            {t('songpage.more_similar')}
          </button>
        </div>
      ) : (
        <p className="text-sm text-white/60">
          {view === 'more' ? t('songpage.more_by').replace('{name}', creatorName) : t('songpage.more_similar')}
        </p>
      )}

      <ul className="space-y-1">
        {list.map((song) => (
          <li key={song.id}>
            <Link
              href={localePath(`/songs/${song.id}`, locale)}
              className="flex items-center gap-3 rounded-xl p-2 hover:bg-white/[0.05] transition-colors"
            >
              {song.coverUrl ? (
                <Image src={song.coverUrl} alt="" width={44} height={44} className="w-11 h-11 rounded-lg object-cover flex-none" />
              ) : (
                <span className="w-11 h-11 rounded-lg bg-white/[0.06] flex items-center justify-center flex-none" aria-hidden="true">
                  <Music2 className="w-4 h-4 text-white/50" />
                </span>
              )}
              <span className="flex flex-col min-w-0 flex-1">
                <span className="text-sm text-white truncate">{song.title}</span>
                {song.byline && <span className="text-xs text-white/60 truncate">{song.byline}</span>}
              </span>
              <Play className="w-4 h-4 text-white/50 flex-none" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
