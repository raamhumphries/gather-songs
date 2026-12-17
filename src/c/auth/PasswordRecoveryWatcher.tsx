'use client'

import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath } from '@/lib/seo'
import { PASSWORD_RESET_PATH } from '@/lib/auth-redirect'
import { isRecoveryFragment } from '@/lib/passwordRecovery'

/**
 * src/c/auth/PasswordRecoveryWatcher.tsx  (v0.11.146 — §0.11.146-A)
 *
 * Mounted once in the root layout. It exists for the half of the
 * password-recovery flow that no server route can see.
 *
 * When Supabase returns a recovery session in the URL **fragment**
 * (`#access_token=…&type=recovery`) rather than as `?code=…`, the
 * fragment never reaches the server: `/auth/callback` finds no code,
 * answers `missing_code`, and the browser carries the fragment along to
 * the page it was bounced to — where supabase-js (`detectSessionInUrl`)
 * quietly signs the reader in. The result the operator reported on
 * 2026-12-17: signed in, on the home page, with no way to set a
 * password and no error anyone could act on.
 *
 * This catches it on whichever page it lands and forwards to the
 * new-password screen.
 *
 * # Why it reads the fragment AND listens for the event
 *
 * `PASSWORD_RECOVERY` is emitted while the supabase-js singleton
 * initialises, which may be before this component mounts — the event
 * alone is a race this would lose. The fragment is the durable half of
 * the same fact and is still in the address bar when the effect runs,
 * because supabase-js only strips it after its own async work. The
 * listener then covers the reverse order. Either signal is enough;
 * both pointing the same way is the normal case.
 *
 * Nothing happens on any ordinary page load: no fragment, no event, no
 * render, no cost beyond one subscription.
 *
 * Behaviour lock: `src/test/password-recovery-watcher.render.test.tsx`.
 */
export function PasswordRecoveryWatcher() {
  const router = useRouter()
  const pathname = usePathname()
  const { locale } = useTranslation()

  useEffect(() => {
    const target = localePath(PASSWORD_RESET_PATH, locale)

    // Already there (or on the way): never bounce the reader off the
    // very screen this exists to deliver them to.
    if (pathname === target || pathname === PASSWORD_RESET_PATH) return

    let done = false
    const go = () => {
      if (done) return
      done = true
      // `replace`, not `push`: Back should not return to a URL whose
      // fragment still carries an access token.
      router.replace(target)
    }

    if (isRecoveryFragment(window.location.hash)) {
      go()
      return
    }

    const supabase = createClient()
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') go()
    })
    return () => data.subscription.unsubscribe()
  }, [router, pathname, locale])

  return null
}
