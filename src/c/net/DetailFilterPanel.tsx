'use client'

import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/I18nProvider'
import { DETAIL_FIELDS, FIELDS_BY_KIND, optionLabel } from '@/lib/roleDetails'
import { DETAIL_PARAM, SERVICE_PARAM, parseDetailFilters } from '@/lib/detailFilters'
import { SERVICES_BY_KIND } from '@/lib/services'

/**
 * src/c/net/DetailFilterPanel.tsx  (v0.11.127 — role-based profiles, stage 3 / P-4)
 *
 * Under the role list in partner search: once a role is chosen, its
 * services and its professional details as visible choices (the same as
 * in the profile editor) — "זמרות אלט שמקליטות מרחוק", "מפיקים עם אולפן
 * בצפון". One choice per field; pressing a chosen one clears it. Before
 * a role is chosen it says what opens up. Rules: src/lib/detailFilters.ts.
 */

interface DetailFilterPanelProps {
  params: Record<string, string>
  update: (key: string, value: string) => void
}

const chip = (on: boolean) =>
  cn(
    'px-2.5 py-1 rounded-full text-xs font-medium transition-all border',
    on ? 'bg-violet-400/20 border-violet-400/50 text-violet-200' : 'bg-white/5 border-white/10 text-white/60 hover:border-white/30 hover:text-white/85',
  )

export function DetailFilterPanel({ params, update }: DetailFilterPanelProps) {
  const { t, locale } = useTranslation()
  const f = parseDetailFilters(params)
  if (!f.kind) return <p className="text-xs text-white/50">{t('net.details_pick_role')}</p>

  const services = SERVICES_BY_KIND[f.kind]
  return (
    <div className="space-y-3">
      <fieldset>
        <legend className="text-xs text-white/60 mb-1.5">{t('net.service')}</legend>
        <div className="flex flex-wrap gap-1.5">
          {services.map((code) => {
            const on = f.service === code
            return (
              <button key={code} type="button" aria-pressed={on} onClick={() => update(SERVICE_PARAM, on ? '' : code)} className={chip(on)}>
                {t(`services.kind.${code}`)}
              </button>
            )
          })}
        </div>
      </fieldset>

      {FIELDS_BY_KIND[f.kind].map((field) => {
        const def = DETAIL_FIELDS[field]
        const key = `${DETAIL_PARAM}${field}`
        if (def.type === 'switch') {
          const on = f.details[field] === true
          return (
            <button key={field} type="button" aria-pressed={on} onClick={() => update(key, on ? '' : '1')} className={cn(chip(on), 'block')}>
              {t(`details.fact.${field}`)}
            </button>
          )
        }
        return (
          <fieldset key={field}>
            <legend className="text-xs text-white/60 mb-1.5">{t(`details.field.${field}`)}</legend>
            <div className="flex flex-wrap gap-1.5">
              {def.options.map((code) => {
                const on = f.details[field] === code
                return (
                  <button key={code} type="button" aria-pressed={on} onClick={() => update(key, on ? '' : code)} className={chip(on)}>
                    {optionLabel(field, code, t, locale)}
                  </button>
                )
              })}
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}
