'use client'

import { useId, useState } from 'react'
import { PenLine } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { localePath } from '@/lib/seo'
import { useTranslation } from '@/i18n/I18nProvider'
import { TAGLINE_MAX } from '@/lib/profileExtras'

/**
 * src/c/dash/TaglinePrompt.tsx  (v0.11.116 — status-board U-7)
 *
 * "קצת עליי" on the dashboard for members who haven't written one yet —
 * the first thing a new member sees after signing up. One short line,
 * saved straight to the profile (owner-only RLS), shown under the name.
 * The dashboard renders it only once m024 has added the column.
 */
export function TaglinePrompt({ userId, username }: { userId: string; username: string | null }) {
  const { t, locale } = useTranslation()
  const id = useId()
  const [value, setValue] = useState('')
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    const tagline = value.trim()
    if (!tagline) return
    setState('saving')
    const { error } = await createClient().from('profiles').update({ tagline } as never).eq('id', userId)
    setState(error ? 'error' : 'saved')
  }

  if (state === 'saved') {
    return (
      <div role="status" className="glass rounded-2xl p-4 mb-6 border border-lime-400/30 text-sm text-white/85">
        {t('dash.tagline_saved')}{' '}
        {username && (
          <a href={localePath(`/pro/${username}`, locale)} className="underline underline-offset-2 text-cyan-300 hover:text-cyan-100">
            {t('dash.tagline_see_profile')}
          </a>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={save} className="glass rounded-2xl p-4 mb-6 border border-cyan-400/30">
      <label htmlFor={`${id}-in`} className="flex items-center gap-2 font-semibold text-white mb-1">
        <PenLine className="w-4 h-4 text-cyan-300" aria-hidden="true" />
        {t('dash.tagline_title')}
      </label>
      <p id={`${id}-help`} className="text-xs text-white/60 mb-2">{t('dash.tagline_help')}</p>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          id={`${id}-in`}
          value={value}
          onChange={(e) => setValue(e.target.value.slice(0, TAGLINE_MAX))}
          maxLength={TAGLINE_MAX}
          dir="auto"
          aria-describedby={`${id}-help`}
          placeholder={t('profile_edit.field_tagline_placeholder')}
          className="input-glass flex-1 min-w-0"
        />
        <button type="submit" disabled={!value.trim() || state === 'saving'} className="btn-cyan text-sm min-h-[40px]">
          {t('dash.tagline_save')}
        </button>
      </div>
      {state === 'error' && <p role="alert" className="text-xs text-red-300 mt-2">{t('dash.tagline_error')}</p>}
    </form>
  )
}
