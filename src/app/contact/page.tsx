import type { Metadata } from 'next'
import Link from 'next/link'
import { Mail, MessageCircle, FileText, HelpCircle, Shield } from 'lucide-react'
import { DirectionalIcon } from '@/c/ui/DirectionalIcon'
import { getServerT } from '@/i18n/serverT'
import { buildPageMetadata, localePath } from '@/lib/seo'

/**
 * /contact — dedicated Contact page.
 *
 * v0.11.56 — strings routed through the i18n dictionary. Email address
 * stays hardcoded (it's a proper noun / contact endpoint, not a UI label).
 * v0.11.59 — added `generateMetadata` for a unique <title>.
 * v0.11.69 — SEO Foundation Phase 1: description + canonical + OG/Twitter.
 */

const CONTACT_EMAIL = 'raamhumphries@gmail.com'

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getServerT()
  return buildPageMetadata({
    title: t('meta.contact.title'),
    description: t('meta.contact.description'),
    brand: t('meta.brand_suffix'),
    canonical: '/contact',
    locale,
  })
}

export default async function ContactPage() {
  const { t, locale } = await getServerT()

  return (
    <div className="container mx-auto px-4 py-12 max-w-4xl">
      {/* Hero */}
      <div className="text-center mb-12">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-400/20 to-violet-500/20 border border-white/10 mb-6">
          <MessageCircle className="w-8 h-8 text-cyan-400" />
        </div>
        <h1 className="text-4xl font-bold text-white mb-4">
          <span className="text-gradient-cyan">{t('contact.title')}</span>
        </h1>
        <p className="text-xl text-white/60 max-w-2xl mx-auto leading-relaxed">
          {t('contact.intro')}
        </p>
      </div>

      {/* Primary email card */}
      <div className="glass rounded-2xl p-8 mb-6 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl mb-4"
          style={{ background: 'var(--cyan-dim)', border: '1px solid rgba(0,229,255,0.25)' }}>
          <Mail className="w-5 h-5" style={{ color: 'var(--cyan)' }} />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">{t('contact.email_title')}</h2>
        <p className="text-white/55 leading-relaxed max-w-xl mx-auto mb-5">
          {t('contact.email_body')}
        </p>
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition-all"
          style={{
            background: 'linear-gradient(135deg, rgba(0,229,255,0.18), rgba(0,229,255,0.08))',
            border: '1px solid rgba(0,229,255,0.35)',
            color: 'var(--cyan)',
          }}
          dir="ltr"
        >
          <Mail className="w-4 h-4" />
          {CONTACT_EMAIL}
        </a>
      </div>

      {/* What to write about — directs different request types to the right place */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <HelpCircle className="w-5 h-5 text-cyan-400" />
            <h3 className="font-semibold text-white">{t('contact.cat_support_title')}</h3>
          </div>
          <p className="text-white/55 text-sm leading-relaxed">
            {t('contact.cat_support_body')}
          </p>
        </div>
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <Shield className="w-5 h-5 text-violet-400" />
            <h3 className="font-semibold text-white">{t('contact.cat_privacy_title')}</h3>
          </div>
          <p className="text-white/55 text-sm leading-relaxed">
            {t('contact.cat_privacy_body')}
          </p>
        </div>
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <FileText className="w-5 h-5 text-amber-400" />
            <h3 className="font-semibold text-white">{t('contact.cat_business_title')}</h3>
          </div>
          <p className="text-white/55 text-sm leading-relaxed">
            {t('contact.cat_business_body')}
          </p>
        </div>
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <MessageCircle className="w-5 h-5 text-lime-400" />
            <h3 className="font-semibold text-white">{t('contact.cat_feedback_title')}</h3>
          </div>
          <p className="text-white/55 text-sm leading-relaxed">
            {t('contact.cat_feedback_body')}
          </p>
        </div>
      </div>

      {/* Reminder that user-to-user contact is via the in-app inbox */}
      <div
        className="glass rounded-2xl p-6 mb-8"
        style={{ borderColor: 'rgba(168,85,247,0.18)' }}
      >
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: 'var(--violet-dim)', border: '1px solid rgba(168,85,247,0.25)' }}>
            <MessageCircle className="w-5 h-5" style={{ color: 'var(--violet)' }} />
          </div>
          <div>
            <h3 className="font-semibold text-white mb-1.5">{t('contact.user_to_user_title')}</h3>
            <p className="text-white/55 text-sm leading-relaxed mb-3">
              {t('contact.user_to_user_body')}
            </p>
            <Link
              href={localePath('/map', locale)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-violet-300 hover:text-violet-200 transition-colors"
            >
              {/* v0.11.57 — "Go to creator map" is a FORWARD navigation
                  (proceed to another page), so the arrow direction flips
                  with the active locale. */}
              <DirectionalIcon intent="forward" className="w-3.5 h-3.5" />
              {t('contact.user_to_user_cta')}
            </Link>
          </div>
        </div>
      </div>

      {/* Back to home */}
      <div className="text-center">
        <Link
          href={localePath('/', locale)}
          className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-white/80 transition-colors"
        >
          {/* v0.11.57 — "Back to home" is a BACK action — direction
              flips with locale (left in LTR, right in RTL). */}
          <DirectionalIcon intent="back" className="w-4 h-4" />
          {t('contact.back_home')}
        </Link>
      </div>
    </div>
  )
}
