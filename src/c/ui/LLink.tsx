'use client'

/**
 * src/c/ui/LLink.tsx  (v0.11.75)
 *
 * Locale-aware drop-in replacement for `next/link`'s `<Link>`. The
 * problem it solves:
 *
 *   A user on `/en/about` clicks a `<Link href="/songs">` and lands at
 *   `/songs` — Hebrew. The URL is correct as an SEO surface (every page
 *   stays at its own canonical URL per v0.11.72's hreflang setup), but
 *   the UX is wrong: the user chose English, and an in-app navigation
 *   should respect that choice until the user explicitly switches via
 *   the LanguageSelector.
 *
 *   `<LLink>` resolves the href through `localePath(href, locale)` —
 *   so the same `<LLink href="/songs">` produces `/songs` for Hebrew
 *   visitors and `/en/songs` for English visitors.
 *
 * # Drop-in compatibility
 *
 * Every prop `next/link` accepts is forwarded as-is. Same children,
 * same className, same `onClick`, same `aria-*`, same `prefetch`,
 * etc. The ONLY behavioural difference is the href rewrite — and even
 * that rewrite is skipped for non-internal hrefs (see below).
 *
 * # When NOT to rewrite
 *
 * The locale-prefix logic ONLY runs when `href` is an internal path
 * that the middleware will route. We deliberately leave these alone:
 *
 *   - `href` not a string (Next.js's `UrlObject` form — vanishingly
 *     rare in this codebase but supported by the underlying `<Link>`).
 *     A UrlObject doesn't know about our locale-prefix convention,
 *     and inventing one would be wrong.
 *   - External URLs (`https://...`, `http://...`) — those are absolute
 *     and the locale prefix doesn't apply.
 *   - Protocol-relative URLs (`//other.com/x`) — equivalent to
 *     absolute. The `startsWith('//')` check ALSO blocks the rare
 *     `//en/songs` shape someone might write hoping for protocol
 *     inheritance; the safe behaviour is to leave it untouched.
 *   - Mailto / tel / sms / news links (`mailto:foo@bar.com`,
 *     `tel:+972-...`) — not navigations.
 *   - Anchor links (`#section`) — staying on the current page.
 *   - Anything not starting with `/` — defensive; the only thing
 *     reachable here that doesn't start with `/` is one of the above,
 *     but we cover the cases conjunctively.
 *
 * # Auth modal hrefs (`/?auth=login&...`)
 *
 * Those START with `/`, so they DO get the locale prefix. That's
 * deliberate: `/?auth=login` opens the auth modal on the home page,
 * and the user on `/en/...` should see the modal on `/en` not on `/`.
 * The `AuthModalTrigger` is mounted in the root layout regardless of
 * locale, so opening the modal at the locale-prefixed home is fine
 * end-to-end.
 *
 * # Hooks order
 *
 * `useTranslation()` is called unconditionally at the top — same rule
 * as everywhere else in this codebase. The conditional logic that
 * follows decides whether to APPLY the locale path, not whether to
 * RESOLVE the locale.
 *
 * # Why this is a separate component (not a higher-order wrapper)
 *
 * A function `localizeHref(href, locale)` would require every caller
 * to call `useTranslation()` and thread the locale through manually.
 * Centralising the hook call here means existing files just change
 * one import (`Link` → `LLink`) and one JSX tag — no useTranslation
 * boilerplate added to files that didn't need it before.
 *
 * Server components can't use this — `'use client'` and `useTranslation`
 * are client-only. Server components compute `localePath(href, locale)`
 * manually after calling `getServerT()`. See `src/c/lay/Footer.tsx`
 * for the canonical server-side pattern.
 */

import Link from 'next/link'
import type { ComponentProps } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'

/**
 * Props mirror `next/link`'s `<Link>` exactly — we forward through.
 * Importing `ComponentProps<typeof Link>` keeps us aligned automatically
 * if `<Link>`'s prop shape ever changes between Next.js versions.
 */
type LLinkProps = ComponentProps<typeof Link>

export function LLink(props: LLinkProps) {
  const { locale } = useTranslation()
  const { href, ...rest } = props

  // Decide whether to apply the locale prefix. The criteria are
  // documented above; the boolean is computed inline for clarity.
  const shouldLocalize =
    typeof href === 'string' &&
    href.startsWith('/') &&
    !href.startsWith('//')

  const resolvedHref = shouldLocalize ? localePath(href as string, locale) : href

  return <Link {...rest} href={resolvedHref} />
}
