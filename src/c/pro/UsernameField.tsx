'use client'

import { useCallback, useEffect, useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { AtSign, Check, Loader2, TriangleAlert } from 'lucide-react'
import { createClient } from '@/lib/sb/client'
import { useTranslation } from '@/i18n/I18nProvider'
import { localePath, SITE_URL } from '@/lib/seo'
import { HelpTooltip } from '@/c/ui/HelpTooltip'
import { checkUsername, normalizeUsername, suggestUsername, USERNAME_MAX } from '@/lib/username'
import {
  changeMyUsername,
  checkUsernameFree,
  type UsernameChangeError,
  type UsernameTakenReason,
} from '@/lib/usernameChange'

/**
 * src/c/pro/UsernameField.tsx  (v0.11.143 — U-9, m034 / OT-23)
 *
 * "Your handle" in the profile editor. Its own section with its own
 * button, NOT part of the main save, because:
 *   • it goes through `change_my_username()` rather than an UPDATE
 *     (the handle is the one column a member may not write directly);
 *   • it needs its own answer first — whether the old address should
 *     still lead here;
 *   • it changes the page's own URL, so it has to navigate afterwards;
 *   • and a refused handle must not stop someone saving their bio.
 *
 * Every explanation is a HelpTooltip (the existing `?` from v0.11.50),
 * on the field, on the address warning and on the forwarding choice —
 * the operator asked that a member understand what they are about to do
 * before they do it, and this change is the one in the editor that
 * reaches outside the site.
 *
 * Rendered only when m034 has run (`supported`); before that the
 * section explains that the step is pending, like the banner and the
 * services fields do.
 */

interface UsernameFieldProps {
  /** The handle in force right now. */
  username: string
  /** The display name, used only to offer a first suggestion. */
  displayName?: string | null
  /** False until m034 adds the columns and the RPCs. */
  supported: boolean
  /** When it was last changed — drives the 30-day note. NULL = never. */
  changedAt?: string | null
}

type Availability = 'idle' | 'checking' | 'ok' | UsernameTakenReason | 'unknown'

export function UsernameField({ username, displayName, supported, changedAt }: UsernameFieldProps) {
  const { t, locale } = useTranslation()
  const router = useRouter()
  const baseId = useId()
  const id = {
    input: `${baseId}-handle`,
    rules: `${baseId}-rules`,
    state: `${baseId}-state`,
    keep: `${baseId}-keep`,
    error: `${baseId}-error`,
  }

  const [value, setValue] = useState(username)
  const [keepRedirect, setKeepRedirect] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string>('')

  const handle = normalizeUsername(value)
  const unchanged = handle === normalizeUsername(username)
  const formatError = handle ? checkUsername(handle) : null
  const suggestion = suggestUsername(displayName)
  const showSuggestion =
    suggestion !== null && unchanged && suggestion !== normalizeUsername(username)

  /** The 30-day gate, judged in the browser only to explain it early;
   *  `change_my_username()` is what actually enforces it. */
  const cooldownUntil = (() => {
    if (!changedAt) return null
    const until = new Date(changedAt)
    until.setDate(until.getDate() + 30)
    return until > new Date() ? until : null
  })()

  const message = (code: UsernameChangeError, until?: string) =>
    code === 'cooldown'
      ? t('username.err_cooldown').replace('{date}', until ?? '')
      : t(`username.err_${code}`)

  // ── Live "is it free" check, debounced ──────────────────────────────
  // Only asked once the handle passes the local rules, so a half-typed
  // handle never produces a "taken" flash. The answer is stored WITH the
  // handle it belongs to, and the visible state is derived from that:
  // nothing is set synchronously in the effect, so a keystroke cannot
  // cascade a render, and a late reply for an older handle is ignored.
  const [checked, setChecked] = useState<{ handle: string; answer: Exclude<Availability, 'idle' | 'checking'> } | null>(null)

  const shouldCheck = supported && !unchanged && handle.length > 0 && formatError === null

  useEffect(() => {
    if (!shouldCheck) return
    const timer = setTimeout(async () => {
      const answer = await checkUsernameFree(createClient(), handle)
      setChecked({ handle, answer: answer ?? 'unknown' })
    }, 450)
    return () => clearTimeout(timer)
  }, [shouldCheck, handle])

  const availability: Availability = !shouldCheck
    ? 'idle'
    : checked?.handle === handle
      ? checked.answer
      : 'checking'

  const save = useCallback(async () => {
    setError('')
    setSaved(false)
    const local = checkUsername(handle)
    if (local) {
      setError(message(local))
      return
    }
    setSaving(true)
    const result = await changeMyUsername(createClient(), handle, keepRedirect)
    setSaving(false)
    if (result.error) {
      setError(message(result.error, result.until))
      return
    }
    setSaved(true)
    // The editor's own address carries the handle, so staying here would
    // leave the browser on a URL that no longer resolves.
    router.replace(localePath(`/pro/${result.username}/edit`, locale))
    router.refresh()
  }, [handle, keepRedirect, locale, router, t]) // eslint-disable-line react-hooks/exhaustive-deps

  const heading = (
    <div className="flex items-center gap-2">
      <AtSign className="w-4 h-4 text-cyan-300/80" aria-hidden="true" />
      <h3 className="text-sm font-semibold text-white/85">{t('username.field_label')}</h3>
      <HelpTooltip label={t('username.field_help_aria')} text={t('username.field_help_body')} />
    </div>
  )

  if (!supported) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-2">
        {heading}
        <p className="text-sm text-white/60">
          <span dir="ltr">@{username}</span>
        </p>
        <p className="text-xs text-white/55">{t('username.unavailable')}</p>
      </div>
    )
  }

  const blocked =
    saving ||
    unchanged ||
    !handle ||
    formatError !== null ||
    availability === 'checking' ||
    availability === 'taken' ||
    availability === 'reserved' ||
    availability === 'lookalike' ||
    cooldownUntil !== null

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
      {heading}

      <p className="text-xs text-white/55">
        {t('username.current')}: <span dir="ltr" className="text-white/80">@{username}</span>
      </p>

      <div>
        <div className="flex items-center gap-2">
          <span className="text-white/45 text-sm" aria-hidden="true" dir="ltr">@</span>
          <input
            id={id.input}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            dir="ltr"
            lang="en"
            inputMode="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={USERNAME_MAX + 8}
            placeholder={t('username.field_placeholder')}
            aria-label={t('username.field_label')}
            aria-describedby={`${id.rules} ${id.state}`}
            aria-invalid={formatError !== null || availability === 'taken'}
            className="input-glass w-full"
          />
        </div>

        <p id={id.rules} className="text-[11px] text-white/45 mt-1">{t('username.hint_rules')}</p>

        {/* One live line: the local rule first, then the server's answer. */}
        <p id={id.state} aria-live="polite" className="text-[11px] mt-1 min-h-[1rem]">
          {!unchanged && formatError ? (
            <span className="text-amber-300/90">{t(`username.err_${formatError}`)}</span>
          ) : availability === 'checking' ? (
            <span className="text-white/50 inline-flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
              {t('username.state_checking')}
            </span>
          ) : availability === 'ok' ? (
            <span className="text-lime-300/90 inline-flex items-center gap-1">
              <Check className="w-3 h-3" aria-hidden="true" />
              {t('username.state_free')}
            </span>
          ) : availability === 'taken' ? (
            <span className="text-amber-300/90">{t('username.err_taken')}</span>
          ) : availability === 'reserved' ? (
            <span className="text-amber-300/90">{t('username.err_reserved')}</span>
          ) : availability === 'lookalike' ? (
            <span className="text-amber-300/90">{t('username.err_lookalike')}</span>
          ) : null}
        </p>
      </div>

      {showSuggestion && (
        <p className="text-xs text-white/60">
          {t('username.suggest_label')}{' '}
          <button
            type="button"
            onClick={() => setValue(suggestion)}
            className="text-cyan-300 hover:text-cyan-100 underline underline-offset-2"
            dir="ltr"
          >
            @{suggestion}
          </button>
        </p>
      )}

      {/* What the change does to the address people already have. Shown
          only once something is actually being changed, so the editor is
          not shouting at someone who came to fix their bio. */}
      {!unchanged && !formatError && (
        <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-3 space-y-2">
          <div className="flex items-start gap-2">
            <TriangleAlert className="w-4 h-4 text-amber-300/90 flex-none mt-0.5" aria-hidden="true" />
            <p className="text-xs text-white/80 whitespace-pre-line">
              {t('username.change_warn_body').replace('{username}', normalizeUsername(username))}
            </p>
            <HelpTooltip
              label={t('username.change_warn_aria')}
              text={`${SITE_URL}/pro/${normalizeUsername(username)}\n\n${t('username.change_warn_body').replace('{username}', normalizeUsername(username))}`}
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={keepRedirect}
              aria-labelledby={id.keep}
              onClick={() => setKeepRedirect((v) => !v)}
              className={`relative inline-flex h-7 w-12 flex-none items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${keepRedirect ? 'bg-lime-400/30 border-lime-400/70' : 'bg-white/[0.06] border-white/15'}`}
            >
              <span
                aria-hidden="true"
                className={`inline-block h-5 w-5 rounded-full transition-transform ${keepRedirect ? 'bg-lime-200 translate-x-[1.45rem] rtl:-translate-x-[1.45rem]' : 'bg-white/60 translate-x-1 rtl:-translate-x-1'}`}
              />
            </button>
            <span id={id.keep} className="text-xs text-white/80">{t('username.keep_redirect_label')}</span>
            <HelpTooltip
              label={t('username.keep_redirect_help_aria')}
              text={t('username.keep_redirect_help_body')}
            />
          </div>
        </div>
      )}

      {cooldownUntil && (
        <p className="text-xs text-amber-300/90">
          {t('username.err_cooldown').replace('{date}', cooldownUntil.toISOString().slice(0, 10))}
        </p>
      )}

      {!unchanged && !cooldownUntil && (
        <p className="text-[11px] text-white/45">{t('username.cooldown_note')}</p>
      )}

      {error && (
        <p id={id.error} role="alert" className="text-sm text-red-300">{error}</p>
      )}
      {saved && !error && (
        <p role="status" className="text-sm text-lime-300">{t('username.saved')}</p>
      )}

      <button type="button" onClick={save} disabled={blocked} className="btn-primary text-sm disabled:opacity-40">
        {saving ? t('username.saving') : t('username.prompt_cta')}
      </button>
    </div>
  )
}
