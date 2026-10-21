/**
 * src/lib/localeRewrite.ts  (v0.11.113 — §0.11.113-A)
 *
 * On Cloudflare (OpenNext) the middleware runs a SECOND time on the path
 * an `/en/...` request was rewritten to (`/en/about` → `/about`). That
 * second run took `/about` for a Hebrew page and overwrote the English
 * locale, so every English URL rendered in Hebrew. `next dev` runs it
 * once, which is why the sweeps never saw it.
 *
 * The first run now forwards a marker header on the rewritten request:
 * the user-visible path (`/en/about`). The second run recognises it —
 * only when the marker really is an English-prefixed path that rewrites
 * to exactly the path being served — and keeps English.
 *
 * A client could send the marker itself; the worst it can do is get the
 * English page at the Hebrew URL (nothing private, responses aren't
 * shared-cached).
 */

export const REWRITE_MARK_HEADER = 'x-gather-rewritten-from'

/** The locale prefix of a path (`/en`, `/en/...`) and the path without it. */
export function splitLocalePrefix(
  pathname: string,
  codes: readonly string[],
): { locale: string; rest: string } | null {
  for (const code of codes) {
    const prefix = `/${code}`
    if (pathname === prefix) return { locale: code, rest: '/' }
    if (pathname.startsWith(`${prefix}/`)) return { locale: code, rest: pathname.slice(prefix.length) }
  }
  return null
}

/**
 * The locale carried over from a first middleware run, or null.
 * `mark` is the marker header's value, `pathname` the path now served.
 */
export function carriedLocale(
  mark: string | null,
  pathname: string,
  codes: readonly string[],
  defaultLocale: string,
): { locale: string; visiblePath: string } | null {
  if (!mark) return null
  const split = splitLocalePrefix(mark, codes)
  if (!split || split.locale === defaultLocale || split.rest !== pathname) return null
  return { locale: split.locale, visiblePath: mark }
}
