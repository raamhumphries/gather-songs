import { ScrollText } from 'lucide-react'

type SongLyricsVariant = 'default' | 'prominent'

interface SongLyricsViewProps {
  /** Raw lyrics text. Empty / null / undefined / whitespace-only → renders nothing. */
  lyrics: string | null | undefined
  /** BCP-47 language tag, e.g. 'he', 'en', 'ar'. Drives `<pre lang={…}>`. */
  lang?: string | null
  /** Visual emphasis. 'prominent' enlarges body for lyrics-only-hero contexts. */
  variant?: SongLyricsVariant

  // ── Translated labels — supplied by the caller ──────────
  //
  // SongLyricsView is a SHARED component (no 'use client', no async)
  // so it can render in both server and client React trees. Hooks like
  // `useTranslation()` (client-only) and helpers like `getServerT()`
  // (async, server-only) are tree-specific, so this component cannot
  // resolve dictionary lookups itself. Callers do the lookup and pass
  // the result in.
  //
  // The server wrapper `<SongLyrics>` (sibling file) is the canonical
  // call site for the song detail page and other server-rendered
  // surfaces. Client callers (ListeningMode, etc.) use this view
  // directly with their own `useTranslation()` results.
  headingLabel: string
  stanzaRoleLabel: string

  /**
   * DOM `id` prefix for the `<section>` and the `<h2>` heading.
   * Defaults to `'song-lyrics'` so existing single-instance usage on
   * the song detail page keeps producing `#song-lyrics` (the
   * documented deep-link anchor from v0.11.62). Multi-instance
   * callers (e.g. the ListeningMode panel coexisting with… no,
   * actually nothing coexists today — but parametrising this is
   * cheap insurance against a future page that wants the lyric in
   * two places).
   */
  idPrefix?: string

  /**
   * 0.11.65 — when `true`, the `<pre>` gets a max-height + overflow-y-auto
   * + `tabIndex={0}` + focus ring. Used by the ListeningMode lyrics
   * panel where the player UI is fixed at the bottom and the lyric must
   * fit within a constrained viewport slice; the user scrolls inside the
   * panel rather than scrolling the page.
   *
   * Default `false` keeps the song detail page behaviour byte-identical:
   * the `<pre>` grows with content and the page scrolls naturally, no
   * pointless tab stop on the lyric body (per WAI-ARIA APG, only add
   * `tabIndex={0}` to non-interactive content when there's an actual
   * reason — a scrollable region IS a reason, an expand-with-content
   * region is NOT).
   */
  scrollable?: boolean
}

// ============================================================
// SongLyricsView — pure presentational lyric block
// ============================================================
//
// History:
//
//   v0.11.62 — initial extraction into SongLyrics (async server
//             component). Region landmark + `<pre>` + `dir="auto"`
//             + stable `#song-lyrics` anchor.
//
//   v0.11.63 — `lang` + `variant='prominent'` props added.
//
//   v0.11.64 — per-stanza ARIA grouping. Body split on blank-line
//             separators, each stanza wrapped in
//             `<span role="group" aria-roledescription="stanza">`.
//
//   v0.11.65 — Split into TWO files:
//
//             • `SongLyricsView` (this file) — sync, no hooks beyond
//               (potentially) `useId()`, no `'use client'`, no async.
//               Renders in both server AND client trees. Takes
//               pre-translated labels via props.
//
//             • `SongLyrics` (sibling) — async server wrapper that
//               does the `getServerT()` lookup, then delegates to
//               this view. Backwards-compatible with the v0.11.62/63/64
//               public API.
//
//             This split exists because the ListeningMode lyrics panel
//             (also new in 0.11.65) is a Client Component, and a
//             Client Component cannot render an async Server
//             Component. Pulling the JSX into a hook-free shared view
//             gives both call sites a single source of truth for the
//             ARIA shape, the stanza-split regex, the variant class
//             sets, and the heading icon.
//
//             Also new in 0.11.65: the `scrollable` prop. ListeningMode
//             needs a height-constrained lyric panel that scrolls
//             internally — adding `max-h-[60vh] overflow-y-auto
//             tabIndex={0}` + visible focus ring lets keyboard-only
//             users scroll the lyric with arrows / Page Up/Down.
//             The song detail page keeps the unconstrained / non-
//             focusable layout it has had since v0.11.62.
//
//   v0.11.66 — Heading promoted h3 → h2. The song detail page used
//             to render every section heading (About / Lyrics /
//             Production Checklist / Suggestions / Creator) at h3
//             directly under the page's h1 (the song title), producing
//             an invalid heading outline (h1 → h3 skipping h2). This
//             release fixes that across all the affected components
//             in lock-step. The heading is now h2 in both places
//             SongLyricsView renders: the song detail page (under h1
//             = song title) AND the ListeningMode lyrics panel (under
//             h1 = page title "שירים" on /songs). Both call sites
//             land h2 as a correct sibling of other top-level page
//             sections — no levels skipped, no out-of-order headings.
// ============================================================
export function SongLyricsView({
  lyrics,
  lang,
  variant = 'default',
  headingLabel,
  stanzaRoleLabel,
  idPrefix = 'song-lyrics',
  scrollable = false,
}: SongLyricsViewProps) {
  const body = lyrics?.trim()
  if (!body) return null

  // Normalize CRLF → LF + lone-CR → LF. Otherwise a stanza break
  // typed on Windows (or pasted from some Mac apps) would not be
  // recognised by the `\n`-anchored split below.
  const normalized = body.replace(/\r\n/g, '\n').replace(/\r/g, '\n')

  // Split on blank-line separators. `[ \t]*` allows lines that
  // contain only whitespace between two newlines (a "blank line"
  // typed as `\n   \n`). `\n+` after catches three-or-more blank
  // lines and collapses them into a single stanza break.
  const stanzas = normalized.split(/\n[ \t]*\n+/)

  // Variant body classes. v0.11.65 — appends scrollable extras when
  // the caller asked for in-panel scrolling: `max-h-[60vh]` caps the
  // pane to a comfortable readable height on most viewports, `tabIndex`
  // + `focus:outline-none focus-visible:ring-2 ring-cyan-400/50`
  // makes the scroll region a keyboard-focus stop with a visible
  // ring that matches the rest of the design system's cyan accent.
  const variantBase =
    variant === 'prominent'
      ? 'font-sans text-lg text-white/85 leading-loose whitespace-pre-wrap break-words m-0'
      : 'font-sans text-base text-white/70 leading-relaxed whitespace-pre-wrap break-words m-0'
  const scrollableExtra = scrollable
    ? ' max-h-[60vh] overflow-y-auto pr-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/50 rounded-md'
    : ''
  const bodyClass = variantBase + scrollableExtra

  const headingId = `${idPrefix}-heading`

  return (
    <section
      id={idPrefix}
      aria-labelledby={headingId}
      className="glass rounded-2xl p-5"
    >
      <h2
        id={headingId}
        className="font-semibold text-white mb-2 flex items-center gap-2"
      >
        <ScrollText
          className="w-4 h-4 text-cyan-400/80"
          aria-hidden="true"
        />
        {headingLabel}
      </h2>

      <pre
        dir="auto"
        lang={lang || undefined}
        className={bodyClass}
        // v0.11.65 — only make the body a tab stop when it's actually
        // scrollable. A non-scrollable lyric block has no use for
        // keyboard focus (the page scrolls; the user uses landmark
        // navigation), so adding `tabIndex` would add a useless step.
        tabIndex={scrollable ? 0 : undefined}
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
