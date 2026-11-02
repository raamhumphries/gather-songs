'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { Send } from 'lucide-react'
import { useTranslation } from '@/i18n/I18nProvider'
import { buildAuthRedirectUrl } from '@/lib/constants'
import { localePath } from '@/lib/seo'
import {
  QUOTE_HAVE, QUOTE_NOTE_MAX, QUOTE_WHEN, quoteHref, quoteMessage,
  type QuoteHave, type QuoteWhen, type Service,
} from '@/lib/services'

/**
 * src/c/pro/QuoteRequest.tsx  (v0.11.126 — role-based profiles, stage 2b / P-3)
 *
 * "Request a quote" on a service provider's profile: which service, when,
 * what you already have — visible choices only — and a note. "Continue to
 * the message" opens the inbox with the message filled in, so the visitor
 * reads it and sends it themselves. Guests sign in first and land on the
 * same draft. Not shown on your own profile.
 */

interface QuoteRequestProps {
  profileId: string
  services: Service[]
  /** The role's wording for the heading ("בקשת הצעה", "קביעת שיעור"…). */
  headingKey: string
  isAuthenticated: boolean
}

const chip = (on: boolean) =>
  `min-h-[40px] px-3 rounded-full text-sm border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
    on ? 'bg-violet-400/25 border-violet-300/70 text-white' : 'bg-white/5 border-white/10 text-white/75 hover:border-white/30'
  }`

export function QuoteRequest({ profileId, services, headingKey, isAuthenticated }: QuoteRequestProps) {
  const { t, locale } = useTranslation()
  const id = useId()
  const [code, setCode] = useState<string | null>(services.length === 1 ? services[0].code : null)
  const [when, setWhen] = useState<QuoteWhen | null>(null)
  const [have, setHave] = useState<QuoteHave[]>([])
  const [note, setNote] = useState('')

  const message = quoteMessage({ code, when, have, note }, t)
  const inbox = quoteHref(profileId, message)
  const href = isAuthenticated ? localePath(inbox, locale) : buildAuthRedirectUrl('message-creator', inbox, locale)

  return (
    <section id="quote" aria-labelledby={`${id}-h`} className="scroll-mt-24 mb-8 rounded-2xl border border-violet-400/35 bg-violet-500/[0.08] p-4 sm:p-5 space-y-4">
      <div>
        <h2 id={`${id}-h`} className="text-lg font-semibold text-white">{t(headingKey)}</h2>
        <p className="text-xs text-white/65 mt-0.5">{t('quote.help')}</p>
      </div>

      {services.length > 1 && (
        <fieldset>
          <legend className="text-sm text-white/85 mb-2">{t('quote.q.service')}</legend>
          <div className="flex flex-wrap gap-2">
            {services.map((s) => (
              <button key={s.code} type="button" aria-pressed={code === s.code} onClick={() => setCode(code === s.code ? null : s.code)} className={chip(code === s.code)}>
                {t(`services.kind.${s.code}`)}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="text-sm text-white/85 mb-2">{t('quote.q.when')}</legend>
        <div className="flex flex-wrap gap-2">
          {QUOTE_WHEN.map((w) => (
            <button key={w} type="button" aria-pressed={when === w} onClick={() => setWhen(when === w ? null : w)} className={chip(when === w)}>
              {t(`quote.when.${w}`)}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm text-white/85 mb-2">{t('quote.q.have')}</legend>
        <div className="flex flex-wrap gap-2">
          {QUOTE_HAVE.map((h) => {
            const on = have.includes(h)
            return (
              <button key={h} type="button" aria-pressed={on} onClick={() => setHave(on ? have.filter((x) => x !== h) : [...have, h])} className={chip(on)}>
                {t(`quote.have.${h}`)}
              </button>
            )
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor={`${id}-note`} className="block text-sm text-white/85 mb-1">{t('quote.q.note')}</label>
        <textarea
          id={`${id}-note`}
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, QUOTE_NOTE_MAX))}
          maxLength={QUOTE_NOTE_MAX}
          rows={3}
          dir="auto"
          className="input-glass w-full text-sm"
        />
        <p className="text-[11px] text-white/45 mt-0.5">{note.length}/{QUOTE_NOTE_MAX}</p>
      </div>

      <Link href={href} className="btn-cyan inline-flex items-center justify-center gap-2 w-full sm:w-auto text-sm px-5 min-h-[44px]">
        <Send className="w-4 h-4" aria-hidden="true" />
        {isAuthenticated ? t('quote.continue') : t('quote.continue_signin')}
      </Link>
      <p className="text-xs text-white/55">{t('quote.after')}</p>
    </section>
  )
}
