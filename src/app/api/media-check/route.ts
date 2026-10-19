import { NextResponse } from 'next/server'
import { YOUTUBE_ID_PATTERN, youTubeEmbedStatusFromHttp, type YouTubeEmbedStatus } from '@/lib/mediaLinks'

/**
 * GET /api/media-check?youtube=<11-char id>  (v0.11.95)
 *
 * Asks YouTube's oEmbed endpoint whether a video can be embedded, so the
 * upload / edit / versions forms can refuse a video that would show
 * "Video unavailable" in our player (owner disabled embedding, private,
 * deleted) and tell the user what to do.
 *
 * Only ever fetches youtube.com with a validated id — the input can't
 * steer the request anywhere else. Answers are cached for an hour.
 * Fails open: anything other than a clear answer is `unknown`.
 */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('youtube') ?? ''
  if (!YOUTUBE_ID_PATTERN.test(id)) {
    return NextResponse.json({ status: 'missing' satisfies YouTubeEmbedStatus }, { status: 400 })
  }
  let status: YouTubeEmbedStatus = 'unknown'
  try {
    const target = `https://www.youtube.com/watch?v=${id}`
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(target)}`, {
      signal: AbortSignal.timeout(5000),
    })
    status = youTubeEmbedStatusFromHttp(res.status)
  } catch {
    status = 'unknown'
  }
  return NextResponse.json(
    { status },
    { headers: { 'Cache-Control': status === 'unknown' ? 'no-store' : 'public, max-age=3600' } },
  )
}
