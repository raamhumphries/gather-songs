'use client'

import { useId } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import { localizeRole } from '@/lib/constants'
import { profileLayout } from '@/lib/profileRoles'
import {
  DETAIL_FIELDS, MANY_MAX, fieldsFor, optionLabel,
  type DetailField, type RoleDetails,
} from '@/lib/roleDetails'

/**
 * src/c/pro/RoleDetailsEditor.tsx  (v0.11.124 — role-based profiles, stage 2a)
 *
 * In the profile editor, right under "expertise": which role is the main
 * one (when there's more than one), and the professional details for the
 * person's roles — switches and visible choices only (no dropdowns, no
 * typed values). The questions follow the roles as they're ticked above.
 * Before m028 (OT-15) it only says the details are coming.
 */

interface RoleDetailsEditorProps {
  supported: boolean
  expertiseTags: string[]
  primaryRole: string | null
  onPrimaryRole: (tag: string | null) => void
  details: RoleDetails
  onDetails: (details: RoleDetails) => void
}

const chip = (on: boolean) =>
  `min-h-[36px] px-3 rounded-full text-sm border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
    on ? 'bg-cyan-400/20 border-cyan-400/60 text-cyan-100' : 'bg-white/5 border-white/10 text-white/70 hover:border-white/30'
  } disabled:opacity-40`

export function RoleDetailsEditor({ supported, expertiseTags, primaryRole, onPrimaryRole, details, onDetails }: RoleDetailsEditorProps) {
  const { t, locale } = useTranslation()
  const id = useId()
  const layout = profileLayout(expertiseTags, primaryRole)
  const fields = fieldsFor(layout.kinds)
  // Ticked roles, in the site's order (the main role stays where it is).
  const roles = profileLayout(expertiseTags).roles

  const set = (field: DetailField, value: RoleDetails[DetailField] | undefined) => {
    const next = { ...details }
    if (value === undefined) delete next[field]
    else next[field] = value
    onDetails(next)
  }

  const toggleOption = (field: DetailField, code: string) => {
    const def = DETAIL_FIELDS[field]
    const current = details[field]
    if (def.type === 'one') {
      set(field, current === code ? undefined : code)
      return
    }
    const list = Array.isArray(current) ? current : []
    const next = list.includes(code) ? list.filter((c) => c !== code) : [...list, code]
    set(field, next.length ? next : undefined)
  }

  return (
    <section aria-labelledby={`${id}-h`} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-4">
      <div>
        <h2 id={`${id}-h`} className="text-sm font-semibold text-white">{t('details.heading')}</h2>
        <p className="text-xs text-white/60 mt-0.5">{t('details.help')}</p>
      </div>

      {!supported ? (
        <p className="text-xs text-white/60">{t('details.unavailable')}</p>
      ) : roles.length === 0 ? (
        <p className="text-xs text-white/60">{t('details.pick_roles_first')}</p>
      ) : (
        <>
          {roles.length > 1 && (
            <fieldset>
              <legend className="text-sm text-white/80 mb-1">{t('details.primary_label')}</legend>
              <p className="text-xs text-white/55 mb-2">{t('details.primary_help')}</p>
              <div className="flex flex-wrap gap-2">
                {roles.map((tag) => {
                  const on = primaryRole === tag
                  return (
                    <button key={tag} type="button" aria-pressed={on} onClick={() => onPrimaryRole(on ? null : tag)} className={chip(on)}>
                      {localizeRole(tag, locale)}
                    </button>
                  )
                })}
              </div>
            </fieldset>
          )}

          {fields.map((field) => {
            const def = DETAIL_FIELDS[field]
            const label = t(`details.field.${field}`)
            if (def.type === 'switch') {
              const on = details[field] === true
              return (
                <div key={field} className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <span id={`${id}-${field}`} className="text-sm text-white/85">{label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-labelledby={`${id}-${field}`}
                    onClick={() => set(field, on ? undefined : true)}
                    className={`relative inline-flex h-7 w-12 flex-none items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${on ? 'bg-lime-400/30 border-lime-400/70' : 'bg-white/[0.06] border-white/15'}`}
                  >
                    <span aria-hidden="true" className={`inline-block h-5 w-5 rounded-full transition-transform ${on ? 'bg-lime-200 translate-x-[1.45rem] rtl:-translate-x-[1.45rem]' : 'bg-white/60 translate-x-1 rtl:-translate-x-1'}`} />
                  </button>
                </div>
              )
            }
            const current = details[field]
            const picked = Array.isArray(current) ? current : typeof current === 'string' ? [current] : []
            const full = def.type === 'many' && picked.length >= MANY_MAX
            return (
              <fieldset key={field}>
                <legend className="text-sm text-white/80 mb-2">
                  {label}
                  {def.type === 'many' && def.options.length > MANY_MAX && <span className="text-xs text-white/50"> · {t('details.many_hint').replace('{n}', String(MANY_MAX))}</span>}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {def.options.map((code) => {
                    const on = picked.includes(code)
                    return (
                      <button key={code} type="button" aria-pressed={on} disabled={!on && full} onClick={() => toggleOption(field, code)} className={chip(on)}>
                        {optionLabel(field, code, t, locale)}
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            )
          })}
        </>
      )}
    </section>
  )
}
