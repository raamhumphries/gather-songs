import { ScrollText } from 'lucide-react'
import { getServerT } from '@/i18n/serverT'

interface SongLyricsProps {
  /**
   * The raw lyrics text. Null / undefined / whitespace-only is treated
   * as "no lyrics" and the component renders nothing — so the caller
   * doesn't need an outer `&&` guard.
   */
  lyrics: string | null | undefined
}

// ============================================================
// SongLyrics — accessible, semantic surface for written lyrics
// ============================================================
//
// v0.11.62.
//
// Before this component existed, `/songs/[id]/page.tsx` rendered the
// lyrics block inline as:
//
//   {song.lyrics && (
//     <div className="glass rounded-2xl p-5">
//       <h3 …>{t('songs.lyrics_section')}</h3>
//       <p className="… whitespace-pre-wrap">{song.lyrics}</p>
//     </div>
//   )}
//
// That worked visually but had three semantic gaps:
//
//   1. `<div>` is not a landmark. AT users (NVDA, JAWS, VoiceOver,
//      TalkBack) couldn't jump to the lyric block via region/landmark
//      navigation — they had to scroll past every preceding card.
//   2. The heading was visually inside the card but not programmatically
//      bound to it; no `aria-labelledby` → no region name announced.
//   3. `<p>` semantically encodes one paragraph. Song lyrics are
//      multi-stanza poetry — the HTML spec explicitly cites poetry as
//      a canonical use case for `<pre>`. Using `<p>` with
//      `whitespace-pre-wrap` keeps the visual line breaks but discards
//      the "this is preformatted, structured text" signal.
//
// What this component does:
//
//   - Returns `null` when there are no lyrics (so the call site stays
//     a clean `<SongLyrics lyrics={song.lyrics} />`).
//   - Wraps the body in `<section id="song-lyrics" aria-labelledby="…">`
//     so AT users get a labelled region landmark, AND so any future
//     "skip to lyrics" link can target `#song-lyrics`.
//   - Uses `<pre>` for the lyric body — the spec-recommended semantic
//     element for poetry. Default monospace font is overridden with
//     `font-sans` so the visual design is unchanged. `whitespace-pre-wrap`
//     preserves the writer's line breaks and stanza spacing; `break-words`
//     handles unusual cases like a single very-long word (URL in a lyric).
//     `m-0` removes the user-agent default `<pre>` margin.
//   - `dir="auto"` on the `<pre>` makes the block honour the lyric's own
//     direction even on a page whose `<html dir>` is the opposite. A
//     Hebrew song on the Hebrew UI still reads RTL; an English song on
//     the Hebrew UI now reads LTR (was previously visually awkward
//     because the inherited `dir="rtl"` right-aligned the English text).
//     `auto` detects from the first strong directional character.
//
// Why a Server Component:
//   The lyric body is static text. No interactivity, no state, no
//   client hooks. Making it a Server Component keeps the JS bundle
//   unchanged — zero new bytes shipped to the browser. The translation
//   helper is `getServerT()` (the server-side equivalent of the
//   `useTranslation()` hook that client components use).
//
// Heading level:
//   `<h3>` matches the rest of the song-detail sections (About,
//   Production Checklist, Suggestions, Creator). The page-wide
//   heading-hierarchy gap (h1 → h3 skipping h2) is intentional design
//   continuity with the existing siblings — fixing it everywhere is a
//   separate, larger refactor.
//
// What this component is NOT:
//   - Not a captioning system. There's no time-synchronised playback,
//     no LRC parsing, no subtitle track. The lyrics are surfaced as
//     plain text alongside the player. The product brief explicitly
//     called captioning out of scope for this iteration.
// ============================================================
export async function SongLyrics({ lyrics }: SongLyricsProps) {
  const body = lyrics?.trim()
  if (!body) return null

  const { t } = await getServerT()

  return (
    <section
      id="song-lyrics"
      aria-labelledby="song-lyrics-heading"
      className="glass rounded-2xl p-5"
    >
      <h3
        id="song-lyrics-heading"
        className="font-semibold text-white mb-2 flex items-center gap-2"
      >
        <ScrollText
          className="w-4 h-4 text-cyan-400/80"
          aria-hidden="true"
        />
        {t('songs.lyrics_section')}
      </h3>

      {/*
        <pre> is the HTML spec's canonical element for poetry. Default
        font is monospace — overridden with `font-sans`. `m-0` neutralizes
        the user-agent default margin. `dir="auto"` lets each song's
        lyrics align by their own direction regardless of the surrounding
        UI direction.
      */}
      <pre
        dir="auto"
        className="font-sans text-base text-white/70 leading-relaxed whitespace-pre-wrap break-words m-0"
      >
        {body}
      </pre>
    </section>
  )
}
