'use client'

/**
 * CreatorReviewsList (0.11.42) — server-hydrated list of reviews on a
 * creator's profile.
 *
 * Marked `'use client'` only so we can attach a Realtime subscription
 * for live insertion of new reviews. The initial render still arrives
 * fully server-rendered from `src/app/pro/[username]/page.tsx`.
 *
 * Anchor for deep-links: the outer element has `id="reviews"` so
 * notifications routed to `/pro/<username>#reviews` scroll the user
 * straight to the list.
 */

import { useEffect, useMemo, useState } from 'react'
import { LLink as Link } from '@/c/ui/LLink'
import { Star, MessageCircle, Calendar } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { formatRelativeDate } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import type { CreatorReviewWithReviewer } from '@/t/database'

interface CreatorReviewsListProps {
  revieweeId: string
  initialReviews: CreatorReviewWithReviewer[]
  currentUserId: string | null
}

function renderReadonlyStars(value: number) {
  return [1, 2, 3, 4, 5].map((star) => (
    <Star
      key={star}
      className={`w-3.5 h-3.5 ${
        value >= star ? 'fill-amber-400 text-amber-400' : 'text-white/55'
      }`}
      aria-hidden="true"
    />
  ))
}

export function CreatorReviewsList({
  revieweeId,
  initialReviews,
  currentUserId,
}: CreatorReviewsListProps) {
  // v0.11.58 — every visible string + the readonly star-row aria-label
  // now flow through the dictionary; `locale` threads into
  // `formatRelativeDate` so review timestamps render in the active
  // language ("3 days ago" vs "לפני 3 ימים").
  const { t, locale } = useTranslation()
  const [reviews, setReviews] = useState<CreatorReviewWithReviewer[]>(initialReviews)
  // v0.11.90 — resync when the server sends fresh reviews. After a review
  // is published, CreatorReviewControl calls router.refresh(); the page
  // re-renders on the server and passes a NEW `initialReviews`, but
  // useState only reads its initial value once — so the list stayed at
  // "(0)" until a full reload (operator report: "ביקורות יוצרים לא עובד").
  // The realtime INSERT below could mask this, but only when realtime
  // delivers. Convention #3: prop → state sync goes through useEffect.
  useEffect(() => {
    setReviews(initialReviews)
  }, [initialReviews])
  const supabase = useMemo(() => createClient(), [])

  // Resync on prop change (e.g. router.refresh after the viewer
  // submits their own review).
  useEffect(() => {
    setReviews(initialReviews)
  }, [initialReviews])

  // Live INSERTs — when someone else reviews this same profile, append
  // it to the top of the list without needing a refresh. We can't pull
  // the joined reviewer profile from the realtime payload (it streams
  // the bare row), so we issue a tiny side-fetch for the reviewer's
  // profile and merge that into the appended row.
  useEffect(() => {
    const channel = supabase
      .channel(`creator-reviews:${revieweeId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'creator_reviews',
          filter: `reviewee_id=eq.${revieweeId}`,
        },
        async (payload) => {
          const row = payload.new as {
            id: string
            reviewee_id: string
            reviewer_id: string
            rating: number
            review_text: string | null
            created_at: string
            updated_at: string
          }
          // Avoid double-insert if the row arrived via router.refresh first.
          setReviews((prev) => (prev.some((r) => r.id === row.id) ? prev : prev))
          // Fetch the reviewer's profile so we can render the avatar/name.
          const { data: reviewer } = await supabase
            .from('profiles')
            .select('id, username, display_name, avatar_url')
            .eq('id', row.reviewer_id)
            .maybeSingle()
          if (!reviewer) return
          setReviews((prev) =>
            prev.some((r) => r.id === row.id)
              ? prev
              : [
                  {
                    ...row,
                    reviewer: reviewer as CreatorReviewWithReviewer['reviewer'],
                  } as CreatorReviewWithReviewer,
                  ...prev,
                ],
          )
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'creator_reviews',
          filter: `reviewee_id=eq.${revieweeId}`,
        },
        (payload) => {
          const row = payload.new as {
            id: string
            rating: number
            review_text: string | null
            updated_at: string
          }
          setReviews((prev) =>
            prev.map((r) =>
              r.id === row.id
                ? { ...r, rating: row.rating, review_text: row.review_text, updated_at: row.updated_at }
                : r,
            ),
          )
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'creator_reviews',
          // DELETE events on REPLICA IDENTITY FULL streams the OLD row,
          // so we can filter on reviewee_id directly.
          filter: `reviewee_id=eq.${revieweeId}`,
        },
        (payload) => {
          const oldRow = payload.old as { id: string }
          setReviews((prev) => prev.filter((r) => r.id !== oldRow.id))
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [revieweeId, supabase])

  return (
    <section id="reviews" className="glass rounded-2xl p-5 scroll-mt-24">
      <header className="flex items-center justify-between mb-4 pb-3 border-b border-white/5">
        <h2 className="text-base font-semibold text-white flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-violet-400" />
          {/* v0.11.58 — `reviews.section_title` carries the `{count}` token
              with the count interpolated. The fallback rendering (`+ " ("…")"`)
              would have produced "Creator reviews (3)" in EN — moving the
              count into the key lets us render "ביקורות יוצרים (3)" with
              the parens in the right place for whichever language ends up
              between them. */}
          {t('reviews.section_title').replace('{count}', String(reviews.length))}
        </h2>
      </header>

      {reviews.length === 0 ? (
        <div className="py-10 text-center text-white/60 text-sm flex flex-col items-center gap-2">
          <Star className="w-8 h-8 opacity-30" />
          {t('reviews.empty')}
        </div>
      ) : (
        <ul className="space-y-3">
          {reviews.map((rv) => {
            const isMine = !!currentUserId && rv.reviewer.id === currentUserId
            return (
              <li
                key={rv.id}
                className={`rounded-xl p-3 border ${
                  isMine
                    ? 'bg-cyan-400/[0.06] border-cyan-400/15'
                    : 'bg-white/[0.03] border-white/[0.06]'
                }`}
              >
                <div className="flex items-start gap-3">
                  {rv.reviewer.avatar_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={rv.reviewer.avatar_url}
                      alt=""
                      className="w-9 h-9 rounded-full object-cover flex-shrink-0"
                    />
                  ) : (
                    <span className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-400 to-violet-500 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                      {(rv.reviewer.display_name || rv.reviewer.username)?.[0]?.toUpperCase() ?? '?'}
                    </span>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
                      <Link
                        href={`/pro/${encodeURIComponent(rv.reviewer.username)}`}
                        className="text-sm font-medium text-white hover:text-cyan-300 transition-colors truncate"
                      >
                        {rv.reviewer.display_name || rv.reviewer.username}
                      </Link>
                      {isMine && (
                        <span className="text-[10px] font-bold rounded-full px-2 py-0.5 bg-cyan-400/20 text-cyan-200">
                          {t('reviews.you_wrote')}
                        </span>
                      )}
                      <span
                        className="flex items-center gap-0.5"
                        dir="ltr"
                        aria-label={t('reviews.rating_aria').replace('{n}', String(rv.rating))}
                      >
                        {renderReadonlyStars(rv.rating)}
                      </span>
                    </div>

                    {rv.review_text && (
                      <p className="text-sm text-white/75 mt-2 leading-relaxed whitespace-pre-wrap break-words">
                        {rv.review_text}
                      </p>
                    )}

                    <p className="text-[10px] text-white/55 mt-2 flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatRelativeDate(rv.created_at, locale)}
                      {rv.updated_at !== rv.created_at && ` ${t('reviews.updated_suffix')}`}
                    </p>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
