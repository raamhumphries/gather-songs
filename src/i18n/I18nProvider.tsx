'use client'

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useTransition,
  type ReactNode,
} from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  DEFAULT_LOCALE,
  getLocaleMeta,
  type LocaleCode,
} from './config'
import { setLocaleAction } from './setLocale'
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
   * Change the active locale. Persists to a cookie via a Server Action
   * and triggers a layout-level revalidation so `<html lang dir>` and
   * every server-rendered string updates on the next paint.
   *
   * Returns immediately; the actual UI swap happens asynchronously after
   * Next.js refreshes. UI that wants to disable the switcher during the
   * transition can read `isChangingLocale`.
   */
  setLocale: (next: LocaleCode) => void
  /**
   * True while a `setLocale` transition is pending. Useful for disabling
   * the LanguageSelector to prevent double-clicks during the brief
   * window between the cookie write and the layout re-render.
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
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isChangingLocale, startTransition] = useTransition()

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
      // pointless navigation and a full layout re-render.
      if (next === initialLocale) return
      startTransition(async () => {
        // v0.11.72: persist the choice via the cookie (so subsequent
        // direct visits respect the preference) AND navigate to the
        // locale-specific URL (so the SEO-meaningful canonical URL
        // matches the active locale).
        //
        // Compute the destination URL by stripping any current
        // `/en` prefix from `pathname` and re-applying it based on
        // the chosen locale.
        //   /about       he → en   →   /en/about
        //   /en/about    en → he   →   /about
        //   /en          en → he   →   /
        //   /            he → en   →   /en
        await setLocaleAction(next)
        const stripped = pathname.replace(/^\/(en|he)(\/|$)/, '/')
        const path = next === 'en'
          ? stripped === '/' ? '/en' : `/en${stripped}`
          : stripped
        // Preserve any query string that was on the current URL.
        // (e.g. `/songs?genre=…&readiness=…` should still carry the
        // filters across the language flip.)
        const qs = searchParams.toString()
        const url = qs ? `${path}?${qs}` : path
        router.push(url)
        // router.push triggers a server roundtrip that will re-render
        // the root layout with the new `<html lang dir>`. No extra
        // refresh() call needed — push() already invalidates the route
        // cache for the new URL.
      })
    },
    [initialLocale, router, pathname, searchParams]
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
