import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { LOCALE_COOKIE_NAME, normaliseLocaleCode } from '@/i18n/config'
import { localePath } from '@/lib/seo'
import { PASSWORD_RESET_PATH, sanitizeAuthRedirect } from '@/lib/auth-redirect'
import { PASSWORD_RECOVERY_COOKIE } from '@/lib/passwordRecovery'

interface CookieToSet {
  name: string
  value: string
  options?: {
    path?: string
    maxAge?: number
    expires?: Date // Date only, never string
    httpOnly?: boolean
    secure?: boolean
    sameSite?: 'lax' | 'strict' | 'none'
  }
}

/**
 * Resolve the active locale at the moment the OAuth callback runs.
 *
 * v0.11.72: the callback route is matcher-EXCLUDED from middleware's
 * locale-prefix logic (the `/auth/callback` path is in
 * `LOCALE_INELIGIBLE_PATHS`). So the only signal we have for the
 * user's locale is the cookie set BEFORE they were redirected to
 * the OAuth provider — `gather_locale`. We read it directly and
 * route the post-callback redirect through `localePath()` so an
 * English user who started at `/en/...` lands back at `/en/dash`
 * after sign-in, not at the un-prefixed `/dash`.
 */
async function getCallbackLocale() {
  const cookieStore = await cookies()
  const raw = cookieStore.get(LOCALE_COOKIE_NAME)?.value
  return normaliseLocaleCode(raw)
}

// Redirect helper that re-opens the auth modal with a contextual reason
// so failures are never silent (previously the route swallowed errors and
// bounced the user to "/" with no explanation).
async function fail(origin: string, code: string, reason?: string) {
  const locale = await getCallbackLocale()
  const params = new URLSearchParams({ auth: 'login', error: code })
  if (reason) params.set('reason', reason)
  return NextResponse.redirect(
    `${origin}${localePath('/', locale)}?${params.toString()}`,
  )
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  // v0.11.74 — sanitize `next` against open-redirect.
  // sanitizeAuthRedirect rejects anything that isn't a same-origin
  // relative path (no protocol-relative `//evil.com`, no absolute
  // `https://evil.com`, no `\` Windows-style paths). On failure
  // we fall back to `/dash`, the same default the previous code
  // used when the query param was absent.
  const rawNext = requestUrl.searchParams.get('next')
  const next = sanitizeAuthRedirect(rawNext) ?? '/dash'
  const origin = requestUrl.origin

  // Supabase may redirect back here with an OAuth/provider error instead
  // of a code — e.g. "server_error / Database error saving new user" when
  // the handle_new_user trigger fails. Surface it rather than hiding it.
  const providerError = requestUrl.searchParams.get('error')
  const errorDescription = requestUrl.searchParams.get('error_description')
  if (providerError) {
    return await fail(origin, 'provider', errorDescription || providerError)
  }

  if (code) {
    const cookieStore = await cookies()

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet: CookieToSet[]) {
            try {
              cookiesToSet.forEach(({ name, value, options }) => {
                const normalizedOptions = options
                  ? {
                      ...options,
                      expires:
                        options.expires && typeof options.expires === 'string'
                          ? new Date(options.expires)
                          : options.expires,
                    }
                  : undefined
                cookieStore.set(name, value, normalizedOptions)
              })
            } catch {
              // ignore — called from a context where cookies are read-only
            }
          },
        },
      }
    )

    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      // v0.11.144 (§0.11.144-A) — a password-recovery link goes to the
      // new-password page, never to `next`. See `isRecoveryExchange`
      // below for how one is recognised.
      const locale = await getCallbackLocale()
      if (isRecoveryExchange(data) || (await askedForPasswordReset())) {
        const toReset = NextResponse.redirect(
          `${origin}${localePath(PASSWORD_RESET_PATH, locale)}`,
        )
        // Spent. Leaving it would divert the next ordinary sign-in from
        // this browser for up to an hour.
        toReset.cookies.set(PASSWORD_RECOVERY_COOKIE, '', { path: '/', maxAge: 0 })
        return toReset
      }

      // v0.11.72: route the post-sign-in redirect through the
      // user's current locale so they land back on the correct
      // language-prefix version of the destination page.
      //
      // The `next` query param may already contain a locale
      // prefix (e.g. if the original guarded page passed
      // `next=/en/dash` via `buildAuthRedirectUrl`). To avoid
      // double-prefixing (`/en/en/dash`), we strip any leading
      // `/en` or `/he` from `next` before re-applying the prefix
      // for the user's current locale.
      //
      // v0.11.74 — `next` is already sanitized at read; we
      // sanitize the COMPOSED final path one more time as
      // defence in depth. If composition somehow produced an
      // unsafe path, we fall back to the locale-aware default.
      const stripped = next.replace(/^\/(en|he)(\/|$)/, '/')
      // `localePath` returns `/en` (no trailing slash) for the
      // root path, but `next` is typically already a relative
      // path like `/dash`. Compose them.
      const composedFinal = locale === 'en'
        ? `/en${stripped === '/' ? '' : stripped}`
        : stripped
      const safeFinal =
        sanitizeAuthRedirect(composedFinal) ?? localePath('/dash', locale)
      return NextResponse.redirect(`${origin}${safeFinal}`)
    }

    // The code was present but the exchange failed (expired/used code,
    // or a server-side error). Tell the user instead of looping silently.
    return await fail(origin, 'exchange', error.message)
  }

  // Neither a code nor an error arrived — malformed callback.
  return await fail(origin, 'missing_code')
}

/**
 * v0.11.144 — did this code come from a password-recovery email?
 *
 * `exchangeCodeForSession` resolves with `redirectType: 'recovery'`
 * for a code minted by `resetPasswordForEmail`, and `null` for a
 * sign-up confirmation or an OAuth round trip. auth-js reads it from
 * the PKCE code verifier it stored when the reset was requested
 * (`"<verifier>/<redirectType>"`), which `@supabase/ssr` keeps in a
 * cookie — so the value reaches this route handler. The same cookie
 * is what makes the exchange possible at all: if it were missing we
 * would be in the `error` branch, never here. A successful exchange
 * therefore always carries a trustworthy `redirectType`.
 *
 * It is read defensively because auth-js 2.106 returns the field at
 * runtime but leaves it out of the published `AuthTokenResponse`
 * type, so `data.redirectType` does not compile. A version that adds
 * it to the type keeps working; one that drops the field returns
 * `undefined` and we fall through to the ordinary `next` redirect —
 * signed in, on `/dash`, which is the pre-v0.11.144 behaviour rather
 * than a crash.
 */
function isRecoveryExchange(data: unknown): boolean {
  return (
    !!data &&
    typeof data === 'object' &&
    'redirectType' in data &&
    (data as { redirectType: unknown }).redirectType === 'recovery'
  )
}

/**
 * v0.11.146 (§0.11.146-A) — did this browser ask for a reset email in
 * the last hour?
 *
 * The second of the two server-side recovery signals, and the one that
 * does not depend on a field auth-js leaves out of its published types.
 * It is set by `markPasswordRecoveryRequested()` in the browser that
 * submitted the "forgot password" form, which is necessarily the same
 * browser that gets here — PKCE already requires it, since the code
 * verifier lives in a cookie beside this one.
 *
 * A false positive costs the reader one extra screen: asked for a reset,
 * then signed in by some other means within the hour, and they are shown
 * the new-password form while already holding a session. They can set a
 * password or navigate away. A false negative costs them the feature,
 * which is the failure this release exists to fix.
 */
async function askedForPasswordReset(): Promise<boolean> {
  const cookieStore = await cookies()
  return cookieStore.get(PASSWORD_RECOVERY_COOKIE)?.value === '1'
}
