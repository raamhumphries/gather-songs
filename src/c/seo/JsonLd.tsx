import type { JSX } from 'react'

/**
 * JsonLd — schema.org structured data helper (v0.11.71).
 *
 * Injects a `<script type="application/ld+json">` block carrying a
 * schema.org object. Modern crawlers (Google, Bing, Yandex, social
 * preview bots) read JSON-LD wherever it lands in the document — head
 * or body — so this component is rendered inline in the page body. No
 * `<head>` portal needed.
 *
 * # Why this lives in `src/c/seo/` (new folder, v0.11.71)
 *
 * SEO surfaces are starting to span multiple modules: `src/app/robots.ts`
 * + `src/app/sitemap.ts` (Next.js File Conventions, must live under app/),
 * `src/lib/seo.ts` (per-route `<head>` metadata helpers, hook-free,
 * server-only), and now a presentational JSON-LD component that
 * needs to be importable from server-tree pages. Putting it in
 * `src/c/seo/` keeps it as a sibling family with the other SEO pieces
 * without crowding `src/c/ui/` (cross-feature primitives) or
 * `src/lib/` (where it would feel out of place — it renders JSX, the
 * other `lib/seo` exports return plain values).
 *
 * # Server Component on purpose
 *
 * No `'use client'`. Pure render of a `<script>` with no event handlers,
 * no hooks, no client-side state. Rendering JSON-LD on the client would
 * delay it past hydration (or, worse, make it invisible to a crawler
 * that doesn't run JS). Server-side render means the `<script>` tag is
 * present in the initial HTML body — the only place crawlers reliably
 * see it.
 *
 * # The `<` escape inside JSON.stringify
 *
 * `JSON.stringify` does not HTML-escape its output. A song title like
 * "The < 5 Hours" would serialise as `"The < 5 Hours"` — a literal
 * `<` inside the `<script>` body. A pathologically constructed string
 * containing the sequence `</script>` would break the JSON-LD block out
 * of its container element entirely; even a benign `<` makes some HTML
 * parsers nervous. The fix is the standard `replace(/</g, '\u003c')`:
 * every `<` becomes the JSON escape `\u003c`. The character is still
 * valid JSON (unescaped after parsing), but no longer carries any HTML
 * meaning inside the script tag.
 *
 * We do NOT need to escape `&` or `>` — `<` is the only character that
 * can prematurely terminate a `<script>` block in spec-compliant
 * HTML5 parsers.
 *
 * # Why the data shape is loose
 *
 * `Record<string, unknown>` rather than a per-type union. schema.org's
 * vocabulary is open — there are hundreds of types and each has dozens
 * of optional properties, many with `oneOf` semantics that don't map
 * cleanly to TypeScript discriminated unions. Type safety is enforced
 * upstream: callers should construct their schema via the typed builder
 * functions in `src/lib/seoSchema.ts` (`buildSongSchema`, `buildProfileSchema`,
 * `buildWebsiteSchema`) and pass the result here. This component is the
 * "render the bytes" layer; the "validate the shape" layer lives in the
 * builders.
 *
 * # `dangerouslySetInnerHTML`
 *
 * Required: React doesn't render text children inside `<script>` tags
 * via children (it would HTML-escape the JSON, corrupting it).
 * `dangerouslySetInnerHTML` is the documented escape hatch for this
 * exact use case, and is safe here because the JSON has already been
 * stringified by JSON.stringify (no user code is evaluated; the only
 * literal injected is the data object's own values, escaped per above).
 */
interface JsonLdProps {
  /** A schema.org object. Construct via the typed builders in
   *  `src/lib/seoSchema.ts` (e.g. `buildSongSchema`, `buildProfileSchema`,
   *  `buildWebsiteSchema`) rather than hand-rolling — the builders
   *  enforce the right `@type`, the right field names, and the privacy
   *  gates (a private song returns `null`; the page then doesn't render
   *  this component). */
  data: Record<string, unknown>
}

export function JsonLd({ data }: JsonLdProps): JSX.Element {
  const json = JSON.stringify(data).replace(/</g, '\\u003c')
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger -- See file-level docstring.
      dangerouslySetInnerHTML={{ __html: json }}
    />
  )
}
