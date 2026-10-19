'use client'

import { useMemo } from 'react'
import { checkMediaLinks, mediaLinkProblemKey, type MediaLinkField, type MediaLinkInputs } from '@/lib/mediaLinks'
import { useYouTubeEmbedCheck, type YouTubeCheckState } from '@/lib/useYouTubeEmbedCheck'

/**
 * useMediaLinkChecks(inputs)  (v0.11.95)
 *
 * The link fields of a form (upload, edit song, version) → per-field
 * translation keys for links that won't play, plus the YouTube
 * embedding check. Forms disable saving while `blocked` (a link won't
 * play) or `checking` (YouTube hasn't answered yet), and store
 * `checks.results[*].url` — the canonical link — instead of the raw input.
 */
export function useMediaLinkChecks(inputs: MediaLinkInputs) {
  const { youtube, spotify, suno, sunoEmbed } = inputs
  const checks = useMemo(
    () => checkMediaLinks({ youtube, spotify, suno, sunoEmbed }),
    [youtube, spotify, suno, sunoEmbed],
  )
  const youTubeState: YouTubeCheckState = useYouTubeEmbedCheck(checks.youTubeId)

  const errors = {} as Record<MediaLinkField, string | null>
  for (const field of Object.keys(checks.results) as MediaLinkField[]) {
    const r = checks.results[field]
    errors[field] = r.ok ? null : mediaLinkProblemKey(field, r.problem)
  }
  if (!errors.youtube && youTubeState === 'blocked') errors.youtube = 'links.youtube_not_embeddable'
  if (!errors.youtube && youTubeState === 'missing') errors.youtube = 'links.youtube_not_found'

  return {
    checks,
    errors,
    blocked: Object.values(errors).some(Boolean),
    checking: youTubeState === 'checking',
  }
}

export type MediaLinkChecksState = ReturnType<typeof useMediaLinkChecks>
