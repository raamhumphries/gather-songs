import Image from 'next/image'
import Link from 'next/link'
import { Edit, Calendar, Headphones } from 'lucide-react'
import type { LocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import { formatRelativeDate, formatAbsoluteDateIL, formatAbsoluteDateTimeIL } from '@/lib/utils'
import { SongRatingControl } from '@/c/sng/SongRatingControl'
import { SongSaveShare } from './SongSaveShare'
import { SongCover } from '@/c/ui/SongCover'
import { imageAltText } from '@/lib/imageAlt'

/**
 * src/c/sng/page/SongHero.tsx  (v0.11.92 — song page redesign)
 *
 * The full-width band at the top of the song page ("B" in the design
 * canvas): cover, kind · genre, the title (the page's only h1), the
 * creator, upload date and plays, readiness / contract badges, the
 * rating control, and Save / Share (+ Edit for the owner).
 *
 * Server component; `t` and `locale` come from the page.
 */

interface SongHeroProps {
  song: {
    id: string
    title: string
    cover_url: string | null
    /** v0.11.132 — picks the generated cover's colour family. */
    genre?: string | null
    /** v0.11.133 — the owner's cover choice (m031); absent before it. */
    cover_style?: string | null
    cover_variant?: number | null
    /** v0.11.149 (A11Y-1, m037) — the uploaded cover's description. */
    cover_alt?: string | null
    created_at: string
    play_count: number
    average_rating: number | null
    rating_count: number | null
  }
  creator: { username: string; displayName: string }
  eyebrow: string
  badges: { label: string; className: string }[]
  isOwner: boolean
  userId: string | null
  userRating: number | null
  saved: boolean
  locale: LocaleCode
  t: (key: string) => string
}

export function SongHero({ song, creator, eyebrow, badges, isOwner, userId, userRating, saved, locale, t }: SongHeroProps) {
  const plays = song.play_count > 0
    ? t(song.play_count === 1 ? 'songs.plays_one' : 'songs.plays_many')
      .replace('{n}', song.play_count.toLocaleString(locale === 'he' ? 'he-IL' : 'en-US'))
    : null

  return (
    <section
      aria-labelledby="song-title"
      className="bg-gradient-to-b from-indigo-950/80 to-transparent"
    >
      <div className="container mx-auto max-w-7xl px-4 pt-6 pb-6 flex flex-col sm:flex-row gap-6 sm:items-end">
        {song.cover_url ? (
          <div className="relative w-36 h-36 sm:w-48 sm:h-48 flex-none rounded-2xl overflow-hidden shadow-2xl shadow-black/50">
            <Image src={song.cover_url} alt={imageAltText(song.cover_alt, song.title)} fill sizes="192px" className="object-cover" priority />
          </div>
        ) : (
          // v0.11.132 — the song's generated cover (the whole square).
          <div className="w-36 h-36 sm:w-48 sm:h-48 flex-none rounded-2xl overflow-hidden border border-white/10 shadow-2xl shadow-black/50">
            <SongCover songId={song.id} genre={song.genre} style={song.cover_style} variant={song.cover_variant} eager className="w-full h-full" />
          </div>
        )}

        <div className="flex-1 min-w-0 space-y-3">
          <p className="text-sm font-semibold text-violet-200">{eyebrow}</p>
          <div className="flex items-start gap-2">
            <h1 id="song-title" className="text-3xl sm:text-5xl font-extrabold text-white leading-tight break-words">
              {song.title}
            </h1>
            {isOwner && (
              <Link
                href={localePath(`/songs/${song.id}/edit`, locale)}
                className="btn-ghost p-2 flex-shrink-0 mt-1"
                aria-label={t('songs.edit_song')}
                title={t('songs.edit_song')}
              >
                <Edit className="w-5 h-5" aria-hidden="true" />
              </Link>
            )}
          </div>

          {/*
            Creator · upload date · plays. The upload date is system-
            generated and never editable — part of the song's copyright-
            proof record. `trg_songs_lock_immutable` (m009) reverts any
            UPDATE of `created_at`. The full timestamp is in the tooltip.
          */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/75">
            <Link href={localePath(`/pro/${creator.username}`, locale)} className="font-semibold text-white hover:text-cyan-200">
              {creator.displayName}
            </Link>
            <span aria-hidden="true">·</span>
            <span
              className="inline-flex items-center gap-1"
              title={`${t('songs.uploaded_tooltip')} — ${formatAbsoluteDateTimeIL(song.created_at, locale)}`}
            >
              <Calendar className="w-3.5 h-3.5 text-cyan-300/80" aria-hidden="true" />
              {t('songs.uploaded_on')} {formatAbsoluteDateIL(song.created_at, locale)}
              <span className="text-white/60">({formatRelativeDate(song.created_at, locale)})</span>
            </span>
            {plays && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1" data-testid="song-play-count">
                  <Headphones className="w-3.5 h-3.5 text-cyan-300/80" aria-hidden="true" />
                  {plays}
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {badges.map((b) => (
              <span key={b.label} className={`badge ${b.className}`}>{b.label}</span>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <SongSaveShare songId={song.id} songTitle={song.title} userId={userId} initialSaved={saved} />
            <SongRatingControl
              songId={song.id}
              averageRating={song.average_rating ?? 0}
              ratingCount={song.rating_count ?? 0}
              userRating={userRating}
              isAuthenticated={!!userId}
              isOwner={isOwner}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
