'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import {
  LOCALE_COOKIE_NAME,
  SUPPORTED_LOCALE_CODES,
  type LocaleCode,
} from './config'

/**
 * Server Action — persist the user's locale choice as a cookie and ask
 * Next.js to revalidate the current path so the next render uses the
 * new locale (including the `<html lang dir>` attributes, which only
 * the layout can set).
 *
 * Why a Server Action rather than a client-only `document.cookie` write:
 *   - We want the cookie to be readable by `cookies()` in the SERVER
 *     layout on the very next render. `document.cookie` writes are racy
 *     against the SSR pipeline and routing — sometimes the server reads
 *     the OLD value and you get a one-frame flash of the wrong locale.
 *   - Server Actions run before any subsequent re-render and the cookie
 *     is set on the response, so the very next server render sees the
 *     new value. No flash.
 *
 * Why `revalidatePath('/', 'layout')`:
 *   - `<html lang dir>` lives in `src/app/layout.tsx`. To re-render the
 *     root layout (so those attributes update on the document element)
 *     we must invalidate the LAYOUT cache, not just the page. The
 *     second arg `'layout'` is what tells Next that. Without it, only
 *     the current page rerenders and `<html>` stays stale.
 *
 * Cookie settings:
 *   - `httpOnly: false` so client code can also read it if it needs to
 *     (the I18nProvider receives the active locale via props, but other
 *     non-React code or analytics scripts might want to peek).
 *   - `sameSite: 'lax'` is the right default for a UX preference — keeps
 *     the cookie alive across OAuth redirects from Supabase Auth.
 *   - `maxAge` = 1 year. The user already chose; don't keep asking.
 *   - `path: '/'` so it applies everywhere in the app.
 *   - No `secure` flag set explicitly — let Next infer it (true in prod
 *     via HTTPS, false in dev over localhost).
 */
export async function setLocaleAction(locale: LocaleCode): Promise<void> {
  // Defensive validation: the action accepts strings from the wire and we
  // must NEVER write an arbitrary value to the cookie — that's how cookie
  // injection bugs happen. The compile-time `LocaleCode` type is just a
  // hint; runtime check is what protects us.
  if (!(SUPPORTED_LOCALE_CODES as readonly string[]).includes(locale)) {
    throw new Error(`Unsupported locale: ${locale}`)
  }

  const cookieStore = await cookies()
  cookieStore.set(LOCALE_COOKIE_NAME, locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365, // 1 year
    sameSite: 'lax',
    httpOnly: false,
  })

  // Force the root layout to re-render so `<html lang dir>` updates on
  // the document element. Without this, only the page tree rerenders and
  // the HTML attributes stay stuck on the previous locale until full nav.
  revalidatePath('/', 'layout')
}
