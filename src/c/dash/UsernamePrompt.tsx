'use client'

import { useId, useState } from 'react'
import { AtSign } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { localePath } from '@/lib/seo'
import { useTranslation } from '@/i18n/I18nProvider'
import { HelpTooltip } from '@/c/ui/HelpTooltip'
import { checkUsername, isPlaceholderUsername, normalizeUsername, USERNAME_MAX } from '@/lib/username'
import { changeMyUsername } from '@/lib/usernameChange'

/**
 * src/c/dash/UsernamePrompt.tsx  (v0.11.143 — U-9, m034 / OT-23)
 *
 * "Choose your own handle", on the dashboard, for a member who never
 * did. Same slot and same shape as TaglinePrompt (v0.11.116).
 *
 * WHY THE DASHBOARD AND NOT THE SIGN-UP FORM
 *   A Google sign-up never sees a form — the member is redirected to
 *   Google and comes back with an account — so a field at sign-up could
 *   only ever serve half the members. And `handle_new_user()` fires at
 *   signUp, BEFORE the email is confirmed, so a handle claimed there
 *   would let unconfirmed accounts sit on names. Asking after the first
 *   sign-in covers both routes with one piece of UI and claims nothing
 *   on behalf of an account that may never be confirmed.
 *
 * TWO DIFFERENT MEMBERS SEE THIS
 *   • someone who signed up after m034 and holds a neutral placeholder
 *     (`user_a3f91c2b`) — nothing is leaking, the handle is just
 *     unmemorable;
 *   • someone who signed up before it, whose handle is the local-part
 *     of their email address, published on their public profile and in
 *     the sitemap. They never chose it and may not know it is there.
 *   The two get different words, because they are not in the same
 *   situation.
 *
 * The old address is NOT forwarded by default here, the opposite of the
 * profile editor's default. A handle nobody chose is either a
 * placeholder no one has shared or the email-derived one the member is
 * here to get rid of — and forwarding that would preserve exactly the
 * link they are closing. Anyone who did share the old address can turn
 * forwarding back on with the switch.
 */

interface UsernamePromptProps {
  /** The handle the member holds right now. */
  username: string
}

export function UsernamePrompt({ username }: UsernamePromptProps) {
  const { t, locale } = useTranslation()
  const baseId = useId()
  const [value, setValue] = useState('')
  const [keepRedirect, setKeepRedirect] = useState(false)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [error, setError] = useState('')
  const [dismissed, setDismissed] = useState(false)
  const [savedAs, setSavedAs] = useState('')

  const handle = normalizeUsername(value)
  const formatError = handle ? checkUsername(handle) : null
  const derived = !isPlaceholderUsername(username)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    const local = checkUsername(handle)
    if (local) {
      setState('error')
      setError(t(`username.err_${local}`))
      return
    }
    setState('saving')
    const result = await changeMyUsername(createClient(), handle, keepRedirect)
    if (result.error) {
      setState('error')
      setError(
        result.error === 'cooldown'
          ? t('username.err_cooldown').replace('{date}', result.until ?? '')
          : t(`username.err_${result.error}`),
      )
      return
    }
    setSavedAs(result.username ?? handle)
    setState('saved')
  }

  if (dismissed) return null

  if (state === 'saved') {
    return (
      <div role="status" className="glass rounded-2xl p-4 mb-6 border border-lime-400/30 text-sm text-white/85">
        {t('username.saved')}{' '}
        <a
          href={localePath(`/pro/${savedAs}`, locale)}
          className="underline underline-offset-2 text-cyan-300 hover:text-cyan-100"
          dir="ltr"
        >
          @{savedAs}
        </a>
      </div>
    )
  }

  return (
    <form onSubmit={save} className="glass rounded-2xl p-4 mb-6 border border-cyan-400/30">
      <div className="flex items-center gap-2 font-semibold text-white mb-1">
        <AtSign className="w-4 h-4 text-cyan-300" aria-hidden="true" />
        <label htmlFor={`${baseId}-in`}>{t('username.prompt_title')}</label>
        <HelpTooltip label={t('username.field_help_aria')} text={t('username.field_help_body')} />
      </div>

      <p id={`${baseId}-help`} className="text-xs text-white/60 mb-2">
        {t(derived ? 'username.prompt_body_derived' : 'username.prompt_body_placeholder')
          .replace('{username}', username)}
      </p>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="text-white/45 text-sm" aria-hidden="true" dir="ltr">@</span>
          <input
            id={`${baseId}-in`}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            maxLength={USERNAME_MAX + 8}
            dir="ltr"
            lang="en"
            autoComplete="off"
            spellCheck={false}
            aria-describedby={`${baseId}-help ${baseId}-rules`}
            aria-invalid={formatError !== null}
            placeholder={t('username.field_placeholder')}
            className="input-glass flex-1 min-w-0"
          />
        </div>
        <button
          type="submit"
          disabled={!handle || formatError !== null || state === 'saving'}
          className="btn-cyan text-sm min-h-[40px] disabled:opacity-40"
        >
          {t('username.prompt_cta')}
        </button>
      </div>

      <p id={`${baseId}-rules`} className="text-[11px] text-white/45 mt-1">{t('username.hint_rules')}</p>
      {formatError && handle && (
        <p className="text-[11px] text-amber-300/90 mt-1">{t(`username.err_${formatError}`)}</p>
      )}

      {/* Only worth asking when there is an address someone might
          already have — a placeholder has never been shared. */}
      {derived && (
        <div className="flex items-center gap-2 mt-3">
          <button
            type="button"
            role="switch"
            aria-checked={keepRedirect}
            aria-labelledby={`${baseId}-keep`}
            onClick={() => setKeepRedirect((v) => !v)}
            className={`relative inline-flex h-7 w-12 flex-none items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${keepRedirect ? 'bg-lime-400/30 border-lime-400/70' : 'bg-white/[0.06] border-white/15'}`}
          >
            <span
              aria-hidden="true"
              className={`inline-block h-5 w-5 rounded-full transition-transform ${keepRedirect ? 'bg-lime-200 translate-x-[1.45rem] rtl:-translate-x-[1.45rem]' : 'bg-white/60 translate-x-1 rtl:-translate-x-1'}`}
            />
          </button>
          <span id={`${baseId}-keep`} className="text-xs text-white/75">{t('username.keep_redirect_label')}</span>
          <HelpTooltip
            label={t('username.keep_redirect_help_aria')}
            text={t('username.keep_redirect_help_body')}
          />
        </div>
      )}

      {state === 'error' && <p role="alert" className="text-xs text-red-300 mt-2">{error}</p>}

      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="text-xs text-white/45 hover:text-white/70 underline underline-offset-2 mt-3"
      >
        {t('username.prompt_dismiss')}
      </button>
    </form>
  )
}
