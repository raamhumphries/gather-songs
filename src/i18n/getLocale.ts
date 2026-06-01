import 'server-only'

import { cookies } from 'next/headers'
import {
  LOCALE_COOKIE_NAME,
  normaliseLocaleCode,
  type LocaleCode,
} from './config'

/**
 * Resolve the active locale on the SERVER.
 *
 * Source of truth = the `gather_locale` cookie. If the cookie is missing
 * or contains an unsupported value, falls back to the default locale
 * (Hebrew) via `normaliseLocaleCode`.
 *
 * Why we don't peek at `Accept-Language`:
 *   - The platform's primary audience is Hebrew-speaking Israelis, and
 *     many of them browse with `Accept-Language: en-US` for other reasons
 *     (work laptops, defaults from a fresh OS install). Auto-detecting
 *     from headers would flip those users to English against their will.
 *   - The user explicitly choosing in the LanguageSelector is the only
 *     signal we trust. The cookie is set by that choice.
 *
 * Called from the root layout once per request. Cheap — `cookies()` is
 * already part of the request fan-out, no extra round-trip.
 */
export async function getCurrentLocale(): Promise<LocaleCode> {
  const cookieStore = await cookies()
  const raw = cookieStore.get(LOCALE_COOKIE_NAME)?.value
  return normaliseLocaleCode(raw)
}
