'use client'

import { LLink as Link } from '@/c/ui/LLink'
import { useState } from 'react'
import {
  Play, Heart, Star, Clock, Music2, FileText, Mic2,
  BookOpen, Megaphone, MessageCircle
} from 'lucide-react'
import { cn, formatDuration, truncate, formatRelativeDate, formatAbsoluteDateIL } from '@/lib/utils'
import {
  READINESS_COLORS,
  CONTRACT_COLORS,
  localizeSongType, localizeReadiness, localizeContractShortLabel, localizeGenre, localizeRole,
} from '@/lib/constants'
import { readOpenCall } from '@/lib/openCall'
import { SongCover } from '@/c/ui/SongCover'
import type { SongWithProfile } from '@/t/database'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { imageAltText } from '@/lib/imageAlt'
import { readSuggestionCount } from '@/lib/songCardStats'

interface SongCardProps {
  song: SongWithProfile
  currentUserId?: string
  isSaved?: boolean
  onSaveToggle?: (songId: string, saved: boolean) => void
}

const SONG_TYPE_ICONS = {
  complete_song: Music2,
  lyrics_only:   FileText,
  melody_only:   Mic2,
}

export function SongCard({ song, currentUserId, isSaved = false, onSaveToggle }: SongCardProps) {
  const { t, locale } = useTranslation()
  const [saved, setSaved] = useState(isSaved)
  const [savingInProgress, setSavingInProgress] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const supabase = createClient()

  const TypeIcon = SONG_TYPE_ICONS[song.song_type as keyof typeof SONG_TYPE_ICONS] ?? Music2
  const openCall = readOpenCall(song)
  // v0.11.150 (CRS-2) — null when this page's query did not ask for it.
  const suggestionCount = readSuggestionCount(song)
  const suggestionLabel = suggestionCount === null
    ? ''
    : suggestionCount === 1
    ? t('songs.card_suggestions_one')
    : t('songs.card_suggestions_many').replace('{count}', String(suggestionCount))

  async function handleSave(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()

    if (!currentUserId) {
      // v0.11.68 — was a bare `/?auth=login` until v0.11.67's
      // "Identified but deferred" list flagged it. Now passes the
      // legacy single-word `reason=save` (already translated as
      // `auth.reason.save` in the CSV and mapped in
      // AuthModalTrigger.mapAuthReason — no new translation needed)
      // and an internal-only `returnTo` so a successful sign-in
      // returns the user to exactly the page they were browsing.
      // `buildAuthRedirectUrl` is not used here because its type
      // signature is the hyphenated `AuthRedirectReason` union
      // (reserved for server-component redirects). Client-side
      // callers use legacy single-word reasons by convention.
      //
      // v0.11.75 — the modal host URL is routed through `localePath`
      // so an English user on `/en/songs/...` who clicks the save
      // heart lands on `/en/?auth=…` — the modal opens on the
      // same-language home page, not a Hebrew-default flash.
      const currentPath = window.location.pathname + window.location.search
      const safeReturnTo = currentPath.startsWith('/') && !currentPath.startsWith('//') ? currentPath : '/'
      const params = new URLSearchParams()
      params.set('auth', 'login')
      params.set('reason', 'save')
      params.set('returnTo', safeReturnTo)
      // A full load on purpose: the sign-in dialog opens from `?auth=` on load.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = `${localePath('/', locale)}?${params.toString()}`
      return
    }
    if (savingInProgress) return

    setSavingInProgress(true)
    try {
      if (saved) {
        await supabase
          .from('song_saves')
          .delete()
          .eq('song_id', song.id)
          .eq('user_id', currentUserId)
        setSaved(false)
        onSaveToggle?.(song.id, false)
      } else {
        await supabase
          .from('song_saves')
          .insert({ song_id: song.id, user_id: currentUserId } as never)
        setSaved(true)
        onSaveToggle?.(song.id, true)
      }
    } finally {
      setSavingInProgress(false)
    }
  }

  return (
    <Link href={`/songs/${song.id}`}>
      <article
        className="group relative overflow-hidden rounded-2xl transition-all duration-300 cursor-pointer"
        style={{
          background: isHovered ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.04)',
          border: isHovered ? '1px solid rgba(255,255,255,0.14)' : '1px solid rgba(255,255,255,0.08)',
          boxShadow: isHovered
            ? '0 12px 40px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.07)'
            : '0 4px 24px rgba(0,0,0,0.25)',
          backdropFilter: 'blur(20px)',
          transform: isHovered ? 'translateY(-2px)' : 'translateY(0)',
        }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Cover image / placeholder */}
        <div className="relative h-44 w-full overflow-hidden">
          {song.cover_url ? (
            <img
              src={song.cover_url!}
              // v0.11.149 (A11Y-1) — the owner's description; without one the
              // cover is decorative: the title is written right beside it.
              alt={imageAltText(song.cover_alt, '')}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            // v0.11.132 — no uploaded cover: the song's generated cover
            // (colour by genre, style by song id) instead of the one
            // gradient every such card used to share.
            <SongCover
              songId={song.id}
              genre={song.genre}
              style={song.cover_style}
              variant={song.cover_variant}
              className="w-full h-full transition-transform duration-500 group-hover:scale-105"
            />
          )}

          {/* Top badges
              v0.11.57 — `top-3 right-3` → `top-3 start-3`. The
              readiness badge sits at the LEADING corner (top-start)
              of the cover so users see the song's status in the
              corner their eye naturally lands first. In RTL that
              corner is the top-right (unchanged); in LTR it's the
              top-left. Paired with the save heart below which now
              sits at the trailing corner. */}
          <div className="absolute top-3 start-3 flex flex-wrap gap-1.5">
            <span className={cn('badge text-xs', READINESS_COLORS[song.readiness])}>
              {localizeReadiness(song.readiness, locale)}
            </span>
          </div>

          {/* Save button */}
          <button
            type="button"
            onClick={handleSave}
            aria-label={
              !currentUserId
                ? t('songs.card_save_signin_aria')
                : saved
                ? t('songs.card_unsave')
                : t('songs.card_save')
            }
            title={
              !currentUserId
                ? t('songs.card_save_signin_title')
                : saved
                ? t('songs.card_unsave')
                : t('songs.card_save')
            }
            // v0.11.57 — `top-3 left-3` → `top-3 end-3`. The save
            // heart sits at the TRAILING corner of the cover (top-end)
            // in both directions: top-left in RTL (unchanged), top-right
            // in LTR (was incorrectly on the left).
            className="absolute top-3 end-3 w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200"
            style={{
              background: 'rgba(0,0,0,0.5)',
              backdropFilter: 'blur(8px)',
              border: !currentUserId
                ? '1px solid rgba(0,229,255,0.3)'
                : '1px solid rgba(255,255,255,0.1)',
            }}
          >
            <Heart
              className="w-4 h-4 transition-all"
              style={{
                color: saved
                  ? '#FF4D6D'
                  : !currentUserId
                  ? 'rgba(0,229,255,0.7)'
                  : 'rgba(255,255,255,0.5)',
                fill: saved ? '#FF4D6D' : 'none',
              }}
            />
          </button>

          {/* Play overlay on hover */}
          {isHovered && (
            <div className="absolute inset-0 flex items-center justify-center"
              style={{ background: 'rgba(0,0,0,0.3)' }}>
              <div className="w-12 h-12 rounded-full flex items-center justify-center"
                style={{ background: 'var(--cyan)', boxShadow: '0 0 24px rgba(0,229,255,0.5)' }}>
                <Play className="w-5 h-5 fill-current text-black mr-0.5" />
              </div>
            </div>
          )}
        </div>

        {/* Content */}
        <div className="p-4 space-y-3">

          {/* Title & type */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-base leading-tight truncate" style={{ color: 'var(--text-primary)' }}>
                {song.title}
              </h3>
            </div>
            <div className="flex items-center gap-1 shrink-0 px-2 py-1 rounded-lg text-xs font-medium"
              style={{ background: 'var(--cyan-dim)', color: 'var(--cyan)', border: '1px solid rgba(0,229,255,0.15)' }}>
              <TypeIcon className="w-3 h-3" />
              {localizeSongType(song.song_type, locale)}
            </div>
          </div>

          {/* Creator */}
          <div className="flex items-center gap-2">
            {song.profiles.avatar_url ? (
              <img src={song.profiles.avatar_url} alt="" className="w-6 h-6 rounded-full object-cover" />
            ) : (
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
                style={{ background: 'var(--violet-dim)', color: 'var(--violet)' }}>
                {(song.profiles.display_name || song.profiles.username || 'U')[0]}
              </div>
            )}
            <span className="text-sm truncate" style={{ color: 'var(--text-secondary)' }}>
              {song.profiles.display_name || song.profiles.username}
            </span>
            {song.genre && (
              <>
                <span style={{ color: 'var(--text-muted)' }}>·</span>
                <span className="text-sm truncate" style={{ color: 'var(--text-muted)' }}>{localizeGenre(song.genre, locale)}</span>
              </>
            )}
          </div>

          {/* v0.11.150 (CRS-2) — when it was published, on its own line: in
              the creator row it squeezed the name to a few letters on
              desktop's narrow cards. Relative time is worked out against
              "now", which differs by a moment between the server's render
              and the browser's, hence suppressHydrationWarning on this one
              element. */}
          {song.created_at && (
            <p className="text-xs -mt-2" style={{ color: 'var(--text-muted)' }}>
              <time
                dateTime={song.created_at}
                title={`${t('songs.uploaded_on')} ${formatAbsoluteDateIL(song.created_at, locale)}`}
                suppressHydrationWarning
              >
                {formatRelativeDate(song.created_at, locale)}
              </time>
            </p>
          )}

          {/* v0.11.118 (#7) — the open call (m025; nothing before it). */}
          {openCall && (
            <p className="flex items-start gap-1.5 text-xs text-amber-100">
              <Megaphone className="w-3.5 h-3.5 flex-none mt-px text-amber-200" aria-hidden="true" />
              <span className="line-clamp-2">
                {t('open_call.card_looking').replace('{roles}', openCall.roles.map((r) => localizeRole(r, locale)).join(' · '))}
              </span>
            </p>
          )}

          {/* Description */}
          {song.description && (
            <p className="text-sm line-clamp-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {truncate(song.description, 90)}
            </p>
          )}

          {/* Tags */}
          {song.song_tags && song.song_tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {song.song_tags.slice(0, 3).map(tag => (
                <span key={tag.id} className="px-2 py-0.5 rounded-md text-xs"
                  style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-muted)' }}>
                  {tag.tag}
                </span>
              ))}
              {song.song_tags.length > 3 && (
                <span className="px-2 py-0.5 rounded-md text-xs"
                  style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text-muted)' }}>
                  +{song.song_tags.length - 3}
                </span>
              )}
            </div>
          )}

          {/* Footer: stats + contract */}
          <div className="flex items-center justify-between pt-1"
            style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>

            <div className="flex items-center gap-3 min-w-0">
              {/* Rating */}
              {song.rating_count > 0 && (
                <div className="flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {song.average_rating?.toFixed(1)}
                  </span>
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    ({song.rating_count})
                  </span>
                </div>
              )}

              {/* v0.11.150 (CRS-2) — suggestions (the site's comments) */}
              {suggestionCount !== null && (
                <div
                  className="flex items-center gap-1"
                  role="img"
                  aria-label={suggestionLabel}
                  data-testid="song-card-suggestions"
                >
                  <MessageCircle className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} aria-hidden="true" />
                  <span className="text-xs" style={{ color: 'var(--text-secondary)' }} aria-hidden="true">
                    {suggestionCount}
                  </span>
                </div>
              )}

              {/* Duration */}
              {song.duration_seconds && (
                <div className="flex items-center gap-1">
                  <Clock className="w-3 h-3" style={{ color: 'var(--text-muted)' }} />
                  <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {formatDuration(song.duration_seconds)}
                  </span>
                </div>
              )}
            </div>

            {/* Contract badge */}
            <span className={cn('badge text-xs', CONTRACT_COLORS[song.contract_type])}>
              <BookOpen className="w-3 h-3" />
              {localizeContractShortLabel(song.contract_type, locale)}
            </span>
          </div>
        </div>
      </article>
    </Link>
  )
}
