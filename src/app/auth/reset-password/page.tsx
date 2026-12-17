import type { Metadata } from 'next'
import { KeyRound } from 'lucide-react'
import { getServerT } from '@/i18n/serverT'
import { ResetPasswordForm } from '@/c/auth/ResetPasswordForm'
import { buildPageMetadata } from '@/lib/seo'
import { PASSWORD_RESET_PATH } from '@/lib/auth-redirect'

/**
 * /auth/reset-password — choose a new password (v0.11.144, §0.11.144-B).
 *
 * The destination of a password-recovery link, one hop after
 * `/auth/callback` exchanged its code for a session. A server wrapper
 * around a client form, the same split as `/write` (v0.11.59): only a
 * `'use client'` component can own the inputs, and only a server
 * component can export `generateMetadata`.
 *
 * `noindex`: the page is useless without a recovery session, and the
 * reader arrives from an email, never from search. It is also listed
 * in `robots.ts`'s gated paths so crawlers don't spend budget on the
 * Hebrew and English variants before discovering there is nothing to
 * index. Both declarations are intentional — robots.txt keeps the
 * crawler away, the meta tag keeps an already-fetched copy out of the
 * index.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.reset_password.title'),
    description: t('meta.reset_password.description'),
    brand: t('meta.brand_suffix'),
    canonical: PASSWORD_RESET_PATH,
    locale,
    noindex: true,
  })
}

export default async function ResetPasswordPage() {
  const { t } = await getServerT()
  return (
    <div className="container mx-auto px-4 py-12 max-w-md">
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400/20 to-violet-500/20 border border-white/10 mb-6">
          <KeyRound className="w-8 h-8 text-cyan-400" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
          {t('auth.reset.title')}
        </h1>
      </div>
      <div className="glass rounded-2xl p-6">
        <ResetPasswordForm />
      </div>
    </div>
  )
}
