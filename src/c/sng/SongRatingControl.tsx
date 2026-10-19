'use client'

/**
 * SongRatingControl — Star rating + sign-in prompt for guests.
 *
 * v0.11.56 — strings routed through the i18n dictionary. GuestPrompt is
 * now invoked with the canonical key `guest.action.rate_song` instead of
 * an inline Hebrew literal.
 */

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Star } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { GuestPrompt } from '@/c/ui/GuestPrompt'
import { useTranslation } from '@/i18n/I18nProvider'
import { reportSaveError } from '@/lib/saveError'

interface SongRatingControlProps {
  songId: string
  averageRating: number
  ratingCount: number
  userRating: number | null
  isAuthenticated: boolean
  isOwner: boolean
}

export function SongRatingControl({
  songId,
  averageRating,
  ratingCount,
  userRating: initialUserRating,
  isAuthenticated,
  isOwner,
}: SongRatingControlProps) {
  const { t } = useTranslation()
  const [userRating, setUserRating] = useState<number | null>(initialUserRating)
  const [hovered, setHovered] = useState(0)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  // The displayed average updates optimistically once the user rates.
  // We don't recalculate accurately on the client (the server will update
  // it via trigger), but we hide stale state until a fresh server fetch.
  const supabase = createClient()

  // Helper: stars to render for a given (non-interactive) numeric value.
  const renderReadonlyStars = (value: number) =>
    [1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        className={`w-4 h-4 ${
          value >= star
            ? 'fill-amber-400 text-amber-400'
            : 'text-white/55'
        }`}
        aria-hidden="true"
      />
    ))

  // v0.11.90 — clicking the star you already gave removes your rating
  // (operator: "לחיצה חוזרת לא מבטלת את הדירוג — אין אפשרות לתקן דירוג
  // בטעות"). A different star still updates it. `song_ratings_delete_own`
  // allows the delete; the stats trigger recomputes on DELETE (m019).
  async function removeRating() {
    if (!isAuthenticated || isOwner || isPending || userRating === null) return
    setError(null)
    startTransition(async () => {
      const raterId = (await supabase.auth.getUser()).data.user?.id
      const { error: delErr } = await supabase
        .from('song_ratings')
        .delete()
        .eq('song_id', songId)
        .eq('rater_id', raterId as string)
      if (delErr) {
        setError(reportSaveError(t('rating.error_remove'), delErr, {
          route: 'songs/rating', userId: raterId, extra: { songId, op: 'delete' },
        }))
        return
      }
      setUserRating(null)
      setHovered(0)
      router.refresh()
    })
  }

  async function submitRating(rating: number) {
    if (!isAuthenticated || isOwner || isPending) return
    if (rating === userRating) {
      removeRating()
      return
    }

    setError(null)

    startTransition(async () => {
      // Upsert: insert if first rating, update otherwise. The DB has a
      // (song_id, rater_id) unique constraint that makes this safe.
      const raterId = (await supabase.auth.getUser()).data.user?.id
      const { error: rpcErr } = await supabase
        .from('song_ratings')
        .upsert(
          {
            song_id: songId,
            rater_id: raterId,
            rating,
          } as never,
          { onConflict: 'song_id,rater_id' }
        )

      if (rpcErr) {
        // v0.11.89 — code in the message + details to Sentry
        // (src/lib/saveError.ts) instead of a bare "try again".
        setError(reportSaveError(t('rating.error_save'), rpcErr, {
          route: 'songs/rating', userId: raterId, extra: { songId },
        }))
        return
      }
      setUserRating(rating)
      // v0.11.89 — re-render the server page so the new average and
      // count show (they update in the DB once m019 is applied).
      router.refresh()
    })
  }

  // ── Owner view: read-only summary, no rating prompt ──────────────────
  if (isOwner) {
    return (
      <div className="flex items-center gap-2" dir="ltr">
        <div className="flex gap-0.5">{renderReadonlyStars(averageRating)}</div>
        <span className="text-white/60 text-xs">({ratingCount})</span>
      </div>
    )
  }

  // ── Guest view: read-only stars + sign-in prompt ────────────────────
  if (!isAuthenticated) {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2" dir="ltr">
          <div className="flex gap-0.5">{renderReadonlyStars(averageRating)}</div>
          <span className="text-white/60 text-xs">({ratingCount})</span>
        </div>
        <GuestPrompt action="guest.action.rate_song" reason="rate" />
      </div>
    )
  }

  // ── Authenticated non-owner: interactive rating ─────────────────────
  const displayValue = hovered || userRating || 0

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2" dir="ltr">
        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((star) => {
            const filled = displayValue >= star
            return (
              <button
                key={star}
                type="button"
                disabled={isPending}
                onClick={() => submitRating(star)}
                onMouseEnter={() => setHovered(star)}
                onMouseLeave={() => setHovered(0)}
                className="transition-transform hover:scale-110 disabled:opacity-50 disabled:cursor-wait"
                aria-label={t('rating.aria_label').replace('{n}', String(star))}
                aria-pressed={userRating === star}
                title={userRating === star ? t('rating.click_again_to_remove') : undefined}
              >
                <Star
                  className={`w-5 h-5 transition-colors ${
                    filled
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-white/55 hover:text-amber-400/60'
                  }`}
                />
              </button>
            )
          })}
        </div>
        <span className="text-white/60 text-xs">
          ({ratingCount}
          {averageRating > 0 ? ` · ${averageRating.toFixed(1)}` : ''})
        </span>
      </div>
      {userRating !== null ? (
        <p className="text-xs text-white/50 flex flex-wrap items-center gap-x-2">
          <span>{t('rating.you_rated').replace('{n}', String(userRating))}</span>
          <button
            type="button"
            onClick={removeRating}
            disabled={isPending}
            className="underline underline-offset-2 hover:text-white/80 disabled:opacity-50"
          >
            {t('rating.remove')}
          </button>
        </p>
      ) : (
        <p className="text-xs text-white/40">{t('rating.hint')}</p>
      )}
      {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
    </div>
  )
}
