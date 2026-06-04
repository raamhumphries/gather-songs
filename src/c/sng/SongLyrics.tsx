import { ScrollText } from 'lucide-react'
import { getServerT } from '@/i18n/serverT'

type SongLyricsVariant = 'default' | 'prominent'

interface SongLyricsProps {
  /**
   * The raw lyrics text. Null / undefined / whitespace-only is treated
   * as "no lyrics" and the component renders nothing — so the caller
   * doesn't need an outer `&&` guard.
   */
  lyrics: string | null | undefined

  /**
   * BCP-47 language tag (e.g. `'he'`, `'en'`, `'ar'`) for the lyric body.
   * 0.11.63 — applied via `<pre lang={…}>` so screen-reader voices
   * pronounce the lyric in its actual language instead of inheriting the
   * surrounding `<html lang>` (which is the page UI language, not
   * necessarily the lyric language). NULL / empty / undefined → no
   * `lang` attribute emitted, the `<pre>` inherits the document's
   * language exactly as before.
   */
  lang?: string | null

  /**
   * Visual emphasis. 0.11.63 — `'prominent'` enlarges the lyric body
   * (`text-lg`), bumps body opacity, and tightens line-height. Used
   * on the song detail page for `song_type === 'lyrics_only'` songs,
   * where the lyrics ARE the song and deserve to be read like a poem
   * rather than skimmed like a metadata block. `'default'` (the
   * fallback) is the pre-0.11.63 baseline.
   */
  variant?: SongLyricsVariant
}

// ============================================================
// SongLyrics — accessible, semantic surface for written lyrics
// ============================================================
//
// v0.11.62 — initial extraction. Wrapped the inline lyric block in
//             `<section aria-labelledby>` + `<pre dir="auto">` so AT
//             users get a labelled region landmark and the spec's
//             canonical poetry element preserves stanza structure.
//
// v0.11.63 — two additions, both opt-in via new props:
//
//   • `lang` — when set, emits `<pre lang={lang}>` so SR voices
//     pronounce the lyric in its own language regardless of the
//     surrounding UI direction. `dir="auto"` (introduced in 0.11.62)
//     handles VISUAL direction; `lang` handles PRONUNCIATION. Both
//     are needed — a Hebrew-UI page with an English-lyric song
//     used to display correctly LTR (thanks to `dir="auto"`) but
//     the SR voice still mispronounced the English words with
//     Hebrew phoneme rules.
//
//   • `variant="prominent"` — enlarges the body for `song_type ===
//     'lyrics_only'` songs, where the lyric is the primary content
//     and the player slot is empty. The `<pre>` becomes the visual
//     anchor of the page instead of a sidebar block.
//
// Behaviour:
//
//   - Returns `null` when `lyrics` is empty / null / undefined /
//     whitespace-only. So the call site stays a clean one-liner
//     with no outer `&&` guard.
//   - Wraps the body in `<section id="song-lyrics"
//     aria-labelledby="song-lyrics-heading">` — region landmark
//     with a labelled name, plus a stable `#song-lyrics` anchor.
//   - `<h3>` matches the page's other section headings (About /
//     Production Checklist / Suggestions / Creator) — preserves
//     visual rhythm and heading hierarchy.
//   - `<pre dir="auto" lang={lang || undefined} …>` for the lyric
//     body. `<pre>` is the HTML spec's canonical element for
//     poetry; `font-sans` overrides the user-agent monospace; the
//     CSS class set varies subtly by `variant`.
//   - `lang || undefined` not `lang ?? ''` — emitting `lang=""`
//     would tell some screen readers "no known language", which is
//     worse than not emitting the attribute at all (the latter
//     correctly inherits `<html lang>`).
//
// Server Component (async). Zero new client JS — the entire
// component renders on the server and ships only HTML.
//
// What this component is NOT (still): a captioning system, a
// time-synchronised display, a lyrics editor. It's a read-only
// surface for `songs.lyrics`.
// ============================================================
export async function SongLyrics({
  lyrics,
  lang,
  variant = 'default',
}: SongLyricsProps) {
  const body = lyrics?.trim()
  if (!body) return null

  const { t } = await getServerT()

  // Visual emphasis vs default — only the body text class differs.
  // The section frame, heading, padding, and rounded corners stay
  // identical so the prominent variant still feels like part of
  // the same page system.
  const bodyClass =
    variant === 'prominent'
      ? 'font-sans text-lg text-white/85 leading-loose whitespace-pre-wrap break-words m-0'
      : 'font-sans text-base text-white/70 leading-relaxed whitespace-pre-wrap break-words m-0'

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
        <pre> is the HTML spec's canonical element for poetry.
        - `dir="auto"` detects from the first strong directional
          character so an English lyric on a Hebrew UI reads LTR.
        - `lang={lang || undefined}` sets pronunciation; we coerce
          empty / null / undefined to `undefined` so React omits the
          attribute entirely rather than emitting `lang=""` (which
          some SRs read as "no known language").
        - `font-sans` overrides the user-agent monospace family.
        - `m-0` neutralizes the default `<pre>` margin so the
          section's `p-5` is the only padding the user sees.
      */}
      <pre
        dir="auto"
        lang={lang || undefined}
        className={bodyClass}
      >
        {body}
      </pre>
    </section>
  )
}
