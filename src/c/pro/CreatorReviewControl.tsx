'use client'

/**
 * CreatorReviewControl (0.11.42) — write/edit a review of another creator.
 *
 * Behaviour matrix (mirrors SongRatingControl):
 *   ┌──────────────────────────────┬──────────────────────────────────────┐
 *   │ State                        │ UI                                    │
 *   ├──────────────────────────────┼──────────────────────────────────────┤
 *   │ Viewing own profile          │ Not rendered (parent decides).        │
 *   │ Guest (no auth)              │ Inline GuestPrompt explaining that    │
 *   │                              │ signing in unlocks reviews.           │
 *   │ Authenticated, has reviewed  │ Edit mode: 5-star interactive + text  │
 *   │                              │ area pre-filled with their review.    │
 *   │                              │ "Update" and "Delete" actions.        │
 *   │ Authenticated, not reviewed  │ Same controls; "Submit" instead of    │
 *   │                              │ "Update", no delete button.           │
 *   └──────────────────────────────┴──────────────────────────────────────┘
 *
 * The DB enforces no-self-review via:
 *   1. A CHECK constraint (creator_reviews_no_self_review).
 *   2. The RLS insert policy (creator_reviews_insert_own).
 * The parent component should ALSO hide this control on the user's own
 * profile — defense in depth, and the empty-state UX is cleaner.
 *
 * Write convention:
 *   Per project rules, every .insert / .update / .upsert / .delete payload
 *   ends with `as never` to work around the supabase-js 2.49+ typing
 *   regression. See .ai-context.md "Convention 1".
 *
 * Hooks ordering note:
 *   ALL hooks are called at the top of the function in a fixed order —
 *   conditional rendering happens AFTER hooks via a single render switch
 *   at the bottom. The 0.11.42 initial draft had useCallbacks after an
 *   early `return null` for the guest branch, which violates the Rules
 *   of Hooks; restructured to keep the hook order stable across all
 *   render paths.
 */

import { useCallback, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Star, Trash2, Loader2, Save, MessageSquarePlus } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { GuestPrompt } from '@/c/ui/GuestPrompt'

const MAX_REVIEW_LENGTH = 1000

interface CreatorReviewControlProps {
  reviewee_id: string
  reviewee_name: string
  isAuthenticated: boolean
  /** The current viewer's own profile id — used to short-circuit if the
   *  parent forgot to gate this control on own-profile (defense in depth). */
  currentUserId: string | null
  /** Pre-loaded existing review by the current user, if any. NULL means
   *  the user hasn't reviewed yet. */
  existingReview: {
    id: string
    rating: number
    review_text: string | null
  } | null
}

export function CreatorReviewControl({
  reviewee_id,
  reviewee_name,
  isAuthenticated,
  currentUserId,
  existingReview,
}: CreatorReviewControlProps) {
  // ── Hooks (always called, in a stable order) ────────────────────────
  const [rating, setRating] = useState<number>(existingReview?.rating ?? 0)
  const [hovered, setHovered] = useState<number>(0)
  const [text, setText] = useState<string>(existingReview?.review_text ?? '')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const submit = useCallback(() => {
    setError(null)
    setInfo(null)
    if (rating < 1 || rating > 5) {
      setError('יש לבחור דירוג בין 1 ל-5 כוכבים.')
      return
    }
    const trimmed = text.trim()
    if (trimmed.length > MAX_REVIEW_LENGTH) {
      setError(`טקסט הביקורת ארוך מדי (מקסימום ${MAX_REVIEW_LENGTH} תווים).`)
      return
    }

    const supabase = createClient()
    startTransition(async () => {
      // Upsert via (reviewee_id, reviewer_id) UNIQUE constraint: if the
      // user already has a row, this rewrites it; otherwise inserts. The
      // DB trigger on INSERT writes the notification; on UPDATE no new
      // notification fires (intentional — review edits should not spam).
      const { error: upErr } = await supabase
        .from('creator_reviews')
        .upsert(
          {
            reviewee_id,
            reviewer_id: currentUserId!,
            rating,
            review_text: trimmed.length > 0 ? trimmed : null,
          } as never,
          { onConflict: 'reviewee_id,reviewer_id' },
        )

      if (upErr) {
        setError('שמירת הביקורת נכשלה. נסה/י שוב.')
        return
      }
      setInfo(
        existingReview
          ? 'הביקורת עודכנה.'
          : `תודה! הביקורת שלך על ${reviewee_name} פורסמה.`,
      )
      // Refresh the server-rendered profile so the new average +
      // review-count badges + the reviews-list rerender.
      router.refresh()
    })
  }, [rating, text, reviewee_id, reviewee_name, currentUserId, existingReview, router])

  const remove = useCallback(() => {
    if (!existingReview) return
    if (!confirm(`למחוק את הביקורת שלך על ${reviewee_name}?`)) return
    setError(null)
    setInfo(null)
    const supabase = createClient()
    startTransition(async () => {
      const { error: delErr } = await supabase
        .from('creator_reviews')
        .delete()
        .eq('id', existingReview.id)
      if (delErr) {
        setError('מחיקת הביקורת נכשלה. נסה/י שוב.')
        return
      }
      setRating(0)
      setText('')
      setInfo('הביקורת נמחקה.')
      router.refresh()
    })
  }, [existingReview, reviewee_name, router])

  // ── Render branches (all hooks already ran) ────────────────────────

  // Defense in depth — should never render this on own profile, but if a
  // future caller forgets, we silently refuse rather than crash on insert.
  const isOwnProfile = !!currentUserId && currentUserId === reviewee_id
  if (isOwnProfile) return null

  // Guest view: read-only prompt to sign in.
  if (!isAuthenticated) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-white/60">
          הוסף ביקורת על {reviewee_name} — דירוג מ-1 עד 5 כוכבים, עם טקסט קצר אם תרצ/י.
        </p>
        <GuestPrompt action={`לכתוב ביקורת על ${reviewee_name}`} />
      </div>
    )
  }

  // Authenticated, not-own-profile view.
  const displayValue = hovered || rating
  const remaining = MAX_REVIEW_LENGTH - text.length

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <MessageSquarePlus className="w-4 h-4 text-cyan-400" />
        <h3 className="text-sm font-semibold text-white">
          {existingReview ? `הביקורת שלך על ${reviewee_name}` : `כתיבת ביקורת על ${reviewee_name}`}
        </h3>
      </div>

      {/* Stars */}
      <div className="flex items-center gap-2" dir="ltr">
        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((star) => {
            const filled = displayValue >= star
            return (
              <button
                key={star}
                type="button"
                disabled={isPending}
                onClick={() => setRating(star)}
                onMouseEnter={() => setHovered(star)}
                onMouseLeave={() => setHovered(0)}
                className="transition-transform hover:scale-110 disabled:opacity-50 disabled:cursor-wait"
                aria-label={`דירוג ${star} מתוך 5 כוכבים`}
              >
                <Star
                  className={`w-6 h-6 transition-colors ${
                    filled
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-white/20 hover:text-amber-400/60'
                  }`}
                />
              </button>
            )
          })}
        </div>
        {rating > 0 && (
          <span className="text-sm text-white/60 mr-2" dir="rtl">
            {rating}/5
          </span>
        )}
      </div>

      {/* Text area */}
      <div className="space-y-1">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={`כתב/י כמה מילים על החוויה שלך עם ${reviewee_name} (אופציונלי, עד ${MAX_REVIEW_LENGTH} תווים)…`}
          rows={4}
          maxLength={MAX_REVIEW_LENGTH}
          disabled={isPending}
          className="input-glass w-full resize-y"
          aria-label="תוכן הביקורת"
        />
        <div className="flex justify-end">
          <span
            className={`text-xs ${
              remaining < 50 ? 'text-amber-300' : 'text-white/30'
            }`}
          >
            נותרו {remaining} תווים
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={submit}
          disabled={isPending || rating < 1}
          className="btn-cyan disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : existingReview ? (
            <Save className="w-4 h-4" />
          ) : (
            <MessageSquarePlus className="w-4 h-4" />
          )}
          {existingReview ? 'עדכן ביקורת' : 'פרסם ביקורת'}
        </button>

        {existingReview && (
          <button
            type="button"
            onClick={remove}
            disabled={isPending}
            className="btn-ghost text-red-300 hover:bg-red-500/10 border-red-500/20 flex items-center gap-2 disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            מחק
          </button>
        )}
      </div>

      {error && <p className="text-xs text-red-400">{error}</p>}
      {info && !error && <p className="text-xs text-lime-300">{info}</p>}
    </div>
  )
}
