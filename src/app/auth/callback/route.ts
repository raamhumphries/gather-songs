import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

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

// Redirect helper that re-opens the auth modal with a contextual reason
// so failures are never silent (previously the route swallowed errors and
// bounced the user to "/" with no explanation).
function fail(origin: string, code: string, reason?: string) {
  const params = new URLSearchParams({ auth: 'login', error: code })
  if (reason) params.set('reason', reason)
  return NextResponse.redirect(`${origin}/?${params.toString()}`)
}

export async function GET(request: Request) {
  const requestUrl = new URL(request.url)
  const code = requestUrl.searchParams.get('code')
  const next = requestUrl.searchParams.get('next') ?? '/dash'
  const origin = requestUrl.origin

  // Supabase may redirect back here with an OAuth/provider error instead
  // of a code — e.g. "server_error / Database error saving new user" when
  // the handle_new_user trigger fails. Surface it rather than hiding it.
  const providerError = requestUrl.searchParams.get('error')
  const errorDescription = requestUrl.searchParams.get('error_description')
  if (providerError) {
    return fail(origin, 'provider', errorDescription || providerError)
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

    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      return NextResponse.redirect(`${origin}${next}`)
    }

    // The code was present but the exchange failed (expired/used code,
    // or a server-side error). Tell the user instead of looping silently.
    return fail(origin, 'exchange', error.message)
  }

  // Neither a code nor an error arrived — malformed callback.
  return fail(origin, 'missing_code')
}
