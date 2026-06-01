import 'server-only'

import { getCurrentLocale } from './getLocale'
import { getDictionary } from './load'
import type { LocaleCode } from './config'

/**
 * Server-side equivalent of the client-side `useTranslation()` hook.
 *
 * Use this from any Server Component (page.tsx, layout.tsx, server-rendered
 * card components) that needs to render localized strings BEFORE the client
 * I18nProvider mounts. Examples: page-level <h1>, hero subtitles, server-
 * rendered footer text, list empty-state messages, page metadata.
 *
 *   // app/foo/page.tsx
 *   import { getServerT } from '@/i18n/serverT'
 *
 *   export default async function FooPage() {
 *     const { t, locale } = await getServerT()
 *     return <h1>{t('songs.page_title')}</h1>
 *   }
 *
 * Behaviour mirrors the client `t()`:
 *   1. Look up the key in the active locale's dictionary.
 *   2. If missing or empty, fall back to the default locale (Hebrew).
 *   3. If still missing, return the literal key (so devs see exactly
 *      which key is untranslated in QA).
 *
 * The `getDictionary(locale)` call already merges the default-locale
 * dictionary in as fallbacks (spread order: default first, then primary
 * on top), so the lookup here is a single `dict[key]`.
 *
 * Why not just do this inline in each page:
 *   - Centralizes the "raw key as visible fallback" policy so it can't
 *     drift between server and client.
 *   - One import line instead of three on every server component.
 *   - Easier to swap out for ICU MessageFormat later if/when we need
 *     pluralization or gender — the change happens here, not in every
 *     page.
 *
 * Performance:
 *   - `getCurrentLocale()` reads the request cookie (already part of the
 *     request fan-out, no extra round-trip).
 *   - `getDictionary()` is cached after the first call per process /
 *     Worker isolate.
 *   - Net cost per call: one cookie read + one Map-ish lookup.
 */
export async function getServerT(): Promise<{
  locale: LocaleCode
  t: (key: string) => string
}> {
  const locale = await getCurrentLocale()
  const dict = getDictionary(locale)
  return {
    locale,
    t: (key: string): string => {
      const v = dict[key]
      // Treat empty string as untranslated (matches client policy in
      // I18nProvider.tsx). The merged dictionary already includes the
      // default-locale fallback for missing keys, so an empty here truly
      // means "not translated in EITHER locale".
      return v !== undefined && v !== '' ? v : key
    },
  }
}
