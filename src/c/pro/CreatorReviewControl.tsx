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
import { useTranslation } from '@/i18n/I18nProvider'
import { reportSaveError } from '@/lib/saveError'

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
  // v0.11.58 — every visible string + every aria-label + every confirm()
  // prompt routed through the dictionary. `{name}` and `{max}` tokens
  // are interpolated via `.replace('{token}', value)`.
  const { t } = useTranslation()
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
      setError(t('reviews.error_rating_range'))
      return
    }
    const trimmed = text.trim()
    if (trimmed.length > MAX_REVIEW_LENGTH) {
      setError(t('reviews.error_too_long').replace('{max}', String(MAX_REVIEW_LENGTH)))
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
        // v0.11.89 — keep the real cause: code in the message, details
        // to Sentry (src/lib/saveError.ts). See m019 for the bug that
        // went undiagnosed because this used to be swallowed.
        setError(reportSaveError(t('reviews.error_save_retry'), upErr, {
          route: 'pro/review', userId: currentUserId, extra: { op: 'upsert' },
        }))
        return
      }
      setInfo(
        existingReview
          ? t('reviews.success_updated')
          : t('reviews.success_published').replace('{name}', reviewee_name),
      )
      // Refresh the server-rendered profile so the new average +
      // review-count badges + the reviews-list rerender.
      router.refresh()
    })
  }, [rating, text, reviewee_id, reviewee_name, currentUserId, existingReview, router, t])

  const remove = useCallback(() => {
    if (!existingReview) return
    if (!confirm(t('reviews.confirm_delete_named').replace('{name}', reviewee_name))) return
    setError(null)
    setInfo(null)
    const supabase = createClient()
    startTransition(async () => {
      const { error: delErr } = await supabase
        .from('creator_reviews')
        .delete()
        .eq('id', existingReview.id)
      if (delErr) {
        setError(reportSaveError(t('reviews.error_delete_retry'), delErr, {
          route: 'pro/review', userId: currentUserId, extra: { op: 'delete' },
        }))
        return
      }
      setRating(0)
      setText('')
      setInfo(t('reviews.success_deleted'))
      router.refresh()
    })
  }, [existingReview, reviewee_name, currentUserId, router, t])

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
          {t('reviews.guest_intro').replace('{name}', reviewee_name)}
        </p>
        <GuestPrompt
          action={t('reviews.guest_action').replace('{name}', reviewee_name)}
          reason="review"
        />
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
          {(existingReview
            ? t('reviews.heading_existing')
            : t('reviews.heading_new')
          ).replace('{name}', reviewee_name)}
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
                // v0.11.90 — clicking the selected star again clears the
                // choice (fix a mis-tap before publishing; an already
                // published review keeps its Update / Delete actions).
                onClick={() => setRating(rating === star ? 0 : star)}
                aria-pressed={rating === star}
                onMouseEnter={() => setHovered(star)}
                onMouseLeave={() => setHovered(0)}
                className="transition-transform hover:scale-110 disabled:opacity-50 disabled:cursor-wait"
                aria-label={t('reviews.star_aria').replace('{n}', String(star))}
              >
                <Star
                  className={`w-6 h-6 transition-colors ${
                    filled
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-white/55 hover:text-amber-400/60'
                  }`}
                />
              </button>
            )
          })}
        </div>
        {rating > 0 && (
          // v0.11.58 — the `mr-2` is a logical inline-end nudge applied
          // unconditionally; the score text is direction-neutral (digits + slash)
          // so leaving it as `mr-2` doesn't hurt either direction, but we
          // also drop `dir="rtl"` on this span since the content has no
          // strong directionality of its own.
          <span className="text-sm text-white/60 ms-2">
            {rating}/5
          </span>
        )}
      </div>

      {/* Text area */}
      <div className="space-y-1">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('reviews.textarea_placeholder')
            .replace('{name}', reviewee_name)
            .replace('{max}', String(MAX_REVIEW_LENGTH))}
          rows={4}
          maxLength={MAX_REVIEW_LENGTH}
          disabled={isPending}
          className="input-glass w-full resize-y"
          aria-label={t('reviews.textarea_aria')}
        />
        <div className="flex justify-end">
          <span
            className={`text-xs ${
              remaining < 50 ? 'text-amber-300' : 'text-white/55'
            }`}
          >
            {t('reviews.chars_remaining').replace('{n}', String(remaining))}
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
          {existingReview ? t('reviews.update_btn') : t('reviews.publish_btn')}
        </button>

        {existingReview && (
          <button
            type="button"
            onClick={remove}
            disabled={isPending}
            className="btn-ghost text-red-300 hover:bg-red-500/10 border-red-500/20 flex items-center gap-2 disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            {t('reviews.delete_short')}
          </button>
        )}
      </div>

      {error && <p role="alert" className="text-xs text-red-400">{error}</p>}
      {info && !error && <p className="text-xs text-lime-300">{info}</p>}
    </div>
  )
}
