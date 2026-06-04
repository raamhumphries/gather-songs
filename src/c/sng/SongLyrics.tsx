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
// v0.11.63 — two opt-in props:
//             • `lang` — emits `<pre lang={…}>` so SR voices pronounce
//               the lyric in its own language regardless of `<html lang>`.
//             • `variant="prominent"` — enlarges the body for
//               `song_type === 'lyrics_only'` songs where the lyric IS
//               the page's primary content.
//
// v0.11.64 — per-stanza ARIA grouping. The lyric body is now split on
//             blank lines (the user's natural stanza separator) and
//             each stanza is wrapped in a `<span role="group"
//             aria-roledescription="stanza"…>`. The outer `<pre>` is
//             kept — it's still the HTML spec's canonical element for
//             poetry and still preserves whitespace inside each stanza.
//
//             Why this matters: screen-reader users browsing long
//             lyrics can now use group/region navigation to skip to
//             "the next stanza" or "the chorus" instead of reading
//             every line linearly. Continuous-reading mode is
//             unaffected — the SR still reads line-by-line — but the
//             rotor / quick-nav lists now include each stanza as a
//             jumpable landmark.
//
//             A single-stanza lyric (no blank lines anywhere) is still
//             wrapped in one `<span role="group">` — the structure is
//             always present, even when there's only one stanza, so
//             the AT exposes a consistent shape across short and long
//             lyrics.
//
//             `aria-roledescription` is a CUSTOM name for the role,
//             not a new role. The underlying role is `group` (the
//             generic ARIA grouping role); the description ("stanza"
//             in English, "בית" in Hebrew) is what the SR speaks. We
//             do NOT use a real `role="paragraph"` or similar because
//             those map to different AT behaviour — `group` is the
//             right primitive for "a chunk of related content the
//             user might want to navigate to".
//
//             Per-LINE structure was considered and deliberately NOT
//             added: modern SRs already read `<pre>` content
//             line-by-line in browse mode, so per-line elements add
//             little for current AT users. Adding `<span>` per line
//             would also risk subtle visual regressions vs. the
//             v0.11.62/63 rendering. When time-synchronised lyrics
//             land (the LRC-style karaoke feature deferred from
//             v0.11.62), per-line `<span data-time>` elements will
//             be added then with the timestamp data they actually
//             need.
//
// Behaviour:
//
//   - Returns `null` when `lyrics` is empty / null / undefined /
//     whitespace-only.
//   - Wraps the body in `<section id="song-lyrics"
//     aria-labelledby="song-lyrics-heading">` (region landmark,
//     stable deep-link anchor).
//   - `<h3>` heading matches the page's other section headings
//     (About / Production Checklist / Suggestions / Creator).
//   - `<pre dir="auto" lang={lang || undefined} …>` for the lyric
//     body — spec-recommended poetry element + per-language
//     pronunciation + per-locale visual direction.
//   - Inside the `<pre>`, one `<span role="group">` per stanza.
//     Stanzas are separated by 1.5em margin-top (close to the
//     blank-line gap the user typed but precise via CSS).
//
// Server Component (async). Zero new client JS.
// ============================================================
export async function SongLyrics({
  lyrics,
  lang,
  variant = 'default',
}: SongLyricsProps) {
  const body = lyrics?.trim()
  if (!body) return null

  const { t } = await getServerT()

  // Normalize CRLF → LF so the stanza split below catches Windows-
  // pasted line endings the same as POSIX ones. JS `\s` includes
  // `\r`, but our split regex is anchored on `\n` to avoid eating
  // lone-CR cases that aren't real line breaks.
  const normalized = body.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  // Split on blank-line separators. The character class `[ \t]*`
  // allows whitespace-only lines between stanzas (a stanza break
  // typed as `\n   \n` is still recognised). `\n+` after the inner
  // newline catches the "three or more blank lines" case.
  const stanzas = normalized.split(/\n[ \t]*\n+/)

  // Body class set — same as v0.11.63, no design regression.
  const bodyClass =
    variant === 'prominent'
      ? 'font-sans text-lg text-white/85 leading-loose whitespace-pre-wrap break-words m-0'
      : 'font-sans text-base text-white/70 leading-relaxed whitespace-pre-wrap break-words m-0'

  // Localised stanza role name. SRs read this as the custom role
  // when entering a stanza group: "בית" in Hebrew, "stanza" in
  // English. Computed once at the top so we don't repeat the
  // dictionary lookup inside the map.
  const stanzaRoleLabel = t('lyrics.stanza_role')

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
        Each stanza is a `<span role="group">` child so AT users
        can jump between stanzas via group navigation. Lines within
        a stanza stay as preserved whitespace inside the span —
        modern SRs already read those line-by-line in browse mode,
        so wrapping each line in its own element would add DOM
        weight without proportional AT benefit.

        - `dir="auto"` keeps visual direction matching the lyric.
        - `lang={lang || undefined}` keeps pronunciation matching
          the lyric (NULL/empty falls back to <html lang>).
        - `font-sans` overrides the user-agent monospace family.
        - `m-0` removes the default `<pre>` margin.

        Inter-stanza gap is `mt-[1.5em]` on non-first stanzas —
        roughly matches the blank-line gap of the v0.11.63 render
        (which was one full line-height of empty), close enough
        that A/B-toggling between versions on a typical lyric is
        not visually disruptive. It also scales with `variant`
        (prominent has bigger text → bigger em → bigger gap).
      */}
      <pre
        dir="auto"
        lang={lang || undefined}
        className={bodyClass}
      >
        {stanzas.map((stanza, sIdx) => (
          <span
            key={sIdx}
            role="group"
            aria-roledescription={stanzaRoleLabel}
            className={sIdx > 0 ? 'block mt-[1.5em]' : 'block'}
          >
            {stanza}
          </span>
        ))}
      </pre>
    </section>
  )
}
