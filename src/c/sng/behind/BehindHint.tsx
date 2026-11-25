'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { BookOpenText } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { probeBehindSupport } from '@/lib/songBehind'

/**
 * src/c/sng/behind/BehindHint.tsx  (v0.11.142 — BH-1 follow-up)
 *
 * One line under the lyrics field saying "Behind the song" exists:
 * - in the upload form ("after publishing you can…"), which probes m033
 *   itself — before OT-22 nothing is shown;
 * - in the edit form, with a link to the owner's page (`href`; the edit
 *   page passes it only once m033 has run).
 */
export function BehindHint({ href }: { href?: string }) {
  const { t } = useTranslation()
  const [supported, setSupported] = useState(!!href)

  useEffect(() => {
    if (href) return
    let cancelled = false
    void probeBehindSupport(createClient()).then((ok) => { if (!cancelled) setSupported(ok) })
    return () => { cancelled = true }
  }, [href])

  if (!supported) return null
  return (
    <p className="mt-2 flex items-start gap-2 text-xs text-white/70 leading-relaxed">
      <BookOpenText className="w-4 h-4 mt-px shrink-0 text-cyan-300" aria-hidden="true" />
      {href ? (
        <span>
          {t('behind.hint_edit')}{' '}
          <Link href={href} className="text-cyan-300 hover:text-cyan-200 underline underline-offset-2">{t('behind.hint_edit_link')}</Link>
        </span>
      ) : (
        <span>{t('behind.hint_upload')}</span>
      )}
    </p>
  )
}
