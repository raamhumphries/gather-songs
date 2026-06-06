'use client'

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE_NAME,
  getLocaleMeta,
  type LocaleCode,
} from './config'
import type { AllDictionaries } from './types'

/**
 * I18n React context shape — what `useTranslation()` returns.
 */
interface I18nContextValue {
  /** The active locale code (e.g. "he", "en"). */
  locale: LocaleCode
  /** Document direction for the active locale ("rtl" | "ltr"). Mirrors
   *  whatever the root layout already set on <html dir>, but exposed
   *  here so client components can apply per-component direction
   *  overrides without re-deriving from the locale code. */
  dir: 'rtl' | 'ltr'
  /**
   * Translation function. Looks `key` up in the current locale's
   * dictionary; if missing or empty, falls back to the default locale;
   * if still missing or empty, returns the literal key.
   *
   * The literal-key fallback is intentional and important — devs see
   * exactly which key is missing in their visible UI (e.g.
   * "nav.discover_songs" instead of an empty string), which beats every
   * other "translation missing" signal in practice.
   */
  t: (key: string) => string
  /**
   * Change the active locale. v0.11.77 — REWRITTEN.
   *
   * The v0.11.72 implementation used a Server Action + `router.push`
   * combo inside `startTransition`. The pattern looked correct on paper,
   * but had a long-tail failure mode in production: in some
   * Cloudflare Workers + OpenNext + Next.js 15 combinations, the
   * `router.push('/en')` call after the awaited Server Action did not
   * complete a navigation — the address bar stayed put, the layout
   * never re-rendered, and the LanguageSelector's `isChangingLocale`
   * remained `true` indefinitely, leaving the button disabled. From
   * the user's perspective: "click EN, nothing happens."
   *
   * v0.11.77 takes a deliberately simpler path that is robust across
   * every environment we deploy to (Vercel, Cloudflare Workers, local
   * `next start`):
   *
   *   1. Write the `gather_locale` cookie directly via `document.cookie`
   *      — instant, doesn't depend on Server Action machinery,
   *      doesn't depend on revalidation timing. The cookie is
   *      `HttpOnly: false` (config.ts:LOCALE_COOKIE_NAME comment) so
   *      client-side writes are supported by design.
   *   2. Use `window.location.assign(url)` for the navigation — full
   *      page reload. This bypasses Next.js's client router entirely,
   *      so any router-internal edge case (RSC payload caching,
   *      middleware-rewrite + push interaction, etc.) is irrelevant.
   *      The middleware on the next request handles everything:
   *      detects the prefix, sets the cookie again on response,
   *      sets the `x-gather-locale` header, rewrites internally.
   *
   * Trade-off: a full page reload costs ~100-300ms over an RSC swap.
   * For a deliberate, rare action like language switching, this is
   * an acceptable cost in exchange for guaranteed-to-work reliability.
   * Users won't switch language often enough to care about the diff;
   * the silent-no-op failure mode of the previous implementation is
   * a much worse UX.
   */
  setLocale: (next: LocaleCode) => void
  /**
   * True while a `setLocale` is mid-flight. The new implementation
   * sets this synchronously on click and the full-page reload that
   * follows clears the entire React tree, so this only stays true
   * for a brief moment before the new page renders. Useful for
   * showing a `cursor-wait` style on the LanguageSelector buttons
   * so a user clicking twice in quick succession doesn't trigger
   * two reloads back-to-back.
   */
  isChangingLocale: boolean
}

const I18nContext = createContext<I18nContextValue | null>(null)

interface I18nProviderProps {
  /** Active locale code at SSR time. Comes from the cookie via the server
   *  layout. */
  initialLocale: LocaleCode
  /** All locale dictionaries, sent down once from the server layout.
   *  See `src/i18n/types.ts` for why we send all, not just the active one. */
  dictionaries: AllDictionaries
  children: ReactNode
}

/**
 * I18nProvider — owns the translation context for the whole app.
 *
 * Mounted in `src/app/layout.tsx` just inside the body so every client
 * component can use `useTranslation()`. The provider does NOT manage the
 * `<html lang dir>` attributes — those live on the root layout, which
 * already has access to the locale via `getCurrentLocale()` and can set
 * them directly on the document element (the only correct place — React
 * can't manage attributes on the <html> tag itself from inside the body).
 *
 * Why we duplicate `locale` here:
 *   - The server sets `<html lang dir>` at SSR time.
 *   - The client also needs to know the active locale for `t()` lookup
 *     and to highlight the LanguageSelector's current choice.
 *   - The provider is just a passthrough — it receives `initialLocale`
 *     from props and never mutates it client-side. The only way to
 *     change locale is `setLocale()`, which does a full server round
 *     trip via the Server Action.
 */
export function I18nProvider({
  initialLocale,
  dictionaries,
  children,
}: I18nProviderProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // v0.11.77 — local loading state replaces `useTransition`'s `isPending`.
  // Set true synchronously on click; the full-page reload that follows
  // unmounts everything, so we never actually need to set false ourselves
  // (the new page renders with fresh state). Kept as plain useState for
  // clarity — useTransition's async-function handling is the root cause
  // of the silent-no-op bug we're fixing.
  const [isChangingLocale, setIsChangingLocale] = useState(false)

  // Stable `t` — depends only on `initialLocale` and `dictionaries`, both
  // of which are stable for the lifetime of a single render pass (and on
  // locale change we get a fresh provider tree from the layout). Wrapped
  // in useCallback so child components that memoise on `t` don't thrash.
  const t = useCallback(
    (key: string): string => {
      const current = dictionaries[initialLocale]
      // Primary lookup. We treat the empty string as "not translated yet"
      // (see `src/i18n/load.ts` for the rationale).
      const primary = current?.[key]
      if (primary !== undefined && primary !== '') return primary

      // Fallback: try the default locale. Skip this step if we ARE the
      // default locale (would be a no-op and a confusing log line on
      // future-us if we add structured "missing translation" tracking).
      if (initialLocale !== DEFAULT_LOCALE) {
        const fallback = dictionaries[DEFAULT_LOCALE]?.[key]
        if (fallback !== undefined && fallback !== '') return fallback
      }

      // Last resort: visible key. Developers see exactly which key needs
      // a translation; users see something at least syntactically stable
      // (rather than an empty span that breaks layout).
      return key
    },
    [initialLocale, dictionaries]
  )

  const setLocale = useCallback(
    (next: LocaleCode) => {
      // No-op if the user clicked the already-active locale. Saves a
      // pointless reload.
      if (next === initialLocale) return

      // Compute the destination URL. The logic mirrors v0.11.72's
      // unchanged: strip any current `/(en|he)/` prefix, then re-apply
      // the prefix iff the target locale is non-default (English).
      //   /about       he → en   →   /en/about
      //   /en/about    en → he   →   /about
      //   /en          en → he   →   /
      //   /            he → en   →   /en
      const stripped = pathname.replace(/^\/(en|he)(\/|$)/, '/')
      const path =
        next === 'en'
          ? stripped === '/'
            ? '/en'
            : `/en${stripped}`
          : stripped
      // Preserve any query string that was on the current URL
      // (e.g. `/songs?genre=…&readiness=…` should still carry the
      // filters across the language flip). Guard against the rare
      // case where `searchParams` returns null mid-render — the
      // ?? '' fallback keeps us safe even though `useSearchParams`
      // is typed as non-null in App Router client components.
      const qs = searchParams?.toString() ?? ''
      const url = qs ? `${path}?${qs}` : path

      // 1. Write the cookie directly. The cookie is non-HttpOnly by
      //    design (see config.ts:LOCALE_COOKIE_NAME comment) so this
      //    works. Wrapped in try/catch because document.cookie can
      //    throw in very restrictive contexts (Safari ITP with the
      //    site in third-party context, sandboxed iframes, etc.) —
      //    but in those cases the middleware on the destination URL
      //    will set the cookie via response header anyway, so the
      //    swallow is safe.
      try {
        const oneYear = 60 * 60 * 24 * 365
        // Same attributes as `setLocaleAction` in `setLocale.ts` and as
        // the middleware writes — kept aligned so reads are consistent.
        document.cookie =
          `${LOCALE_COOKIE_NAME}=${next}; path=/; max-age=${oneYear}; samesite=lax`
      } catch {
        // Intentional — see comment above.
      }

      // 2. Mark loading state. The page is about to reload entirely,
      //    so this only matters during the brief moment between the
      //    click and the navigation taking effect (browsers typically
      //    show their own loading indicator within ~50ms).
      setIsChangingLocale(true)

      // 3. Full-page navigation. window.location.assign rather than
      //    window.location.href = ... — assign() is the documented,
      //    spec-compliant API and behaves identically across all
      //    browsers. router.push is deliberately NOT used (see the
      //    big v0.11.77 docstring on `setLocale` above).
      window.location.assign(url)
    },
    [initialLocale, pathname, searchParams]
  )

  const value = useMemo<I18nContextValue>(
    () => ({
      locale: initialLocale,
      dir: getLocaleMeta(initialLocale).dir,
      t,
      setLocale,
      isChangingLocale,
    }),
    [initialLocale, t, setLocale, isChangingLocale]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

/**
 * useTranslation — the hook every client component should use to read
 * translations.
 *
 * Throws if called outside an `<I18nProvider>`. That's intentional — a
 * silent fallback would hide bugs (a stray client component rendered
 * outside the provider tree would just print raw keys forever and no
 * one would notice until QA).
 */
export function useTranslation(): I18nContextValue {
  const ctx = useContext(I18nContext)
  if (!ctx) {
    throw new Error(
      'useTranslation() must be called inside an <I18nProvider>. Check that src/app/layout.tsx still wraps its children in the provider.'
    )
  }
  return ctx
}
