import Link from 'next/link'
import Image from 'next/image'
import { Users } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import type { SongListItem } from '@/lib/songPage'
import { SongCover } from '@/c/ui/SongCover'

/**
 * src/c/dash/DashFollowing.tsx  (v0.11.148 — CRS-1, m036 / OT-27)
 *
 * "חדש ממי שאני עוקב/ת אחריו" on /dash: the newest public songs of the
 * people I follow (src/lib/follow.ts → getFollowingSongs), a link to the
 * whole list on /songs?following=1 and one to /following.
 *
 * The caller renders it only when m036 has run and I follow someone;
 * with no songs yet it says so instead of disappearing, so the member
 * knows the follow worked. Same card look as DashOpenCalls, in the
 * site's cyan instead of the open call's amber.
 */

interface DashFollowingProps {
  songs: SongListItem[]
  locale: LocaleCode
  t: (key: string) => string
}

export function DashFollowing({ songs, locale, t }: DashFollowingProps) {
  return (
    <section aria-labelledby="dash-following-heading" className="glass rounded-2xl p-5 mb-8 border border-cyan-400/15">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 id="dash-following-heading" className="text-base font-semibold text-white flex items-center gap-2">
          <Users className="w-4 h-4 text-cyan-300" aria-hidden="true" />
          {t('dash.following_title')}
        </h2>
        <div className="flex items-center gap-3 text-xs">
          {songs.length > 0 && (
            <Link href={localePath('/songs?following=1', locale)} className="text-cyan-300 hover:text-cyan-200">
              {t('dash.following_all')}
            </Link>
          )}
          <Link href={localePath('/following', locale)} className="text-white/60 hover:text-white">
            {t('dash.following_manage')}
          </Link>
        </div>
      </div>
      {songs.length === 0 ? (
        <p className="text-sm text-white/60">{t('dash.following_empty')}</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {songs.map((s) => (
            <li key={s.id} className="min-w-0">
              <Link
                href={localePath(`/songs/${s.id}`, locale)}
                className="flex items-center gap-3 rounded-xl bg-white/[0.04] border border-white/[0.06] p-3 hover:bg-white/[0.07] transition-colors min-w-0"
              >
                {s.coverUrl ? (
                  <Image src={s.coverUrl} alt="" width={48} height={48} className="w-12 h-12 rounded-lg object-cover flex-none" />
                ) : (
                  <SongCover songId={s.id} genre={s.genre} style={s.coverStyle} variant={s.coverVariant} className="w-12 h-12 rounded-lg flex-none" />
                )}
                <span className="min-w-0 flex flex-col">
                  <span className="font-semibold text-white truncate">{s.title}</span>
                  {s.byline && <span className="text-xs text-white/55 truncate">{s.byline}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
