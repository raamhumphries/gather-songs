'use client'

/**
 * SongRatingControl — Star rating + sign-in prompt for guests.
 *
 * Behaviour matrix:
 *   ┌──────────────────────┬──────────────────────────────────────────────────┐
 *   │ State                │ UI                                                │
 *   ├──────────────────────┼──────────────────────────────────────────────────┤
 *   │ Owner of the song    │ Read-only average + count. No "rate" UI.         │
 *   │ Guest (no auth)      │ Read-only average + count. Inline GuestPrompt    │
 *   │                      │ explaining that signing in unlocks rating.       │
 *   │ Authenticated, non-  │ Interactive 5-star control. Shows the user's     │
 *   │ owner, has rated     │ own rating; tapping a different star updates it. │
 *   │ Authenticated, non-  │ Same as above but unfilled stars; first tap      │
 *   │ owner, not yet rated │ submits a new rating.                            │
 *   └──────────────────────┴──────────────────────────────────────────────────┘
 *
 * The DB enforces these rules too (RLS policy song_ratings_insert) — this
 * component only handles the UX layer.
 */

import { useState, useTransition } from 'react'
import { Star } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { GuestPrompt } from '@/c/ui/GuestPrompt'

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
  const [userRating, setUserRating] = useState<number | null>(initialUserRating)
  const [hovered, setHovered] = useState(0)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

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

  async function submitRating(rating: number) {
    if (!isAuthenticated || isOwner || isPending) return

    setError(null)

    startTransition(async () => {
      // Upsert: insert if first rating, update otherwise. The DB has a
      // (song_id, rater_id) unique constraint that makes this safe.
      const { error: rpcErr } = await supabase
        .from('song_ratings')
        .upsert(
          {
            song_id: songId,
            rater_id: (await supabase.auth.getUser()).data.user?.id,
            rating,
          } as never,
          { onConflict: 'song_id,rater_id' }
        )

      if (rpcErr) {
        setError('שמירת הדירוג נכשלה. נסה/י שוב.')
        return
      }
      setUserRating(rating)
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
        <GuestPrompt action="לדרג את השיר" />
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
                aria-label={`דירוג ${star} מתוך 5`}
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
      {userRating !== null && (
        <p className="text-xs text-white/50">דירגת {userRating} כוכבים</p>
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  )
}
