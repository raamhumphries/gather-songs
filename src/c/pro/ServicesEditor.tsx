'use client'

import { useId } from 'react'
import { useTranslation } from '@/i18n/I18nProvider'
import { profileLayout } from '@/lib/profileRoles'
import {
  SERVICES_MAX, SERVICE_NOTE_MAX, TURNAROUNDS, servicesFor,
  type Service, type Turnaround,
} from '@/lib/services'

/**
 * src/c/pro/ServicesEditor.tsx  (v0.11.126 — role-based profiles, stage 2b / P-3)
 *
 * In the profile editor, under the professional details: "What I offer".
 * One switch per service the person's roles can offer; a service that's
 * on asks its turnaround (visible choices), remote work (a switch) and a
 * short optional note. Saved in `profiles.services` (m028 / OT-15) —
 * before m028 it says the services are coming.
 */

interface ServicesEditorProps {
  supported: boolean
  expertiseTags: string[]
  primaryRole: string | null
  services: Service[]
  onServices: (services: Service[]) => void
}

const chip = (on: boolean) =>
  `min-h-[36px] px-3 rounded-full text-sm border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
    on ? 'bg-cyan-400/20 border-cyan-400/60 text-cyan-100' : 'bg-white/5 border-white/10 text-white/70 hover:border-white/30'
  }`

function Switch({ on, labelledBy, onToggle, disabled = false }: { on: boolean; labelledBy: string; onToggle: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-labelledby={labelledBy}
      onClick={onToggle}
      disabled={disabled}
      className={`relative inline-flex h-7 w-12 flex-none items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 disabled:opacity-40 ${on ? 'bg-lime-400/30 border-lime-400/70' : 'bg-white/[0.06] border-white/15'}`}
    >
      <span aria-hidden="true" className={`inline-block h-5 w-5 rounded-full transition-transform ${on ? 'bg-lime-200 translate-x-[1.45rem] rtl:-translate-x-[1.45rem]' : 'bg-white/60 translate-x-1 rtl:-translate-x-1'}`} />
    </button>
  )
}

export function ServicesEditor({ supported, expertiseTags, primaryRole, services, onServices }: ServicesEditorProps) {
  const { t } = useTranslation()
  const id = useId()
  const codes = servicesFor(profileLayout(expertiseTags, primaryRole).kinds)
  const byCode = new Map(services.map((s) => [s.code, s]))
  const full = services.filter((s) => codes.includes(s.code)).length >= SERVICES_MAX

  const update = (code: string, patch: Partial<Service> | null) => {
    if (patch === null) return onServices(services.filter((s) => s.code !== code))
    const current = byCode.get(code)
    const next: Service = { ...(current ?? { code }), ...patch }
    if (next.turnaround === undefined) delete next.turnaround
    if (!next.remote) delete next.remote
    if (!next.note) delete next.note
    onServices(current ? services.map((s) => (s.code === code ? next : s)) : [...services, next])
  }

  return (
    <section id="services-editor" aria-labelledby={`${id}-h`} className="scroll-mt-24 rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
      <div>
        <h2 id={`${id}-h`} className="text-sm font-semibold text-white">{t('services.editor_heading')}</h2>
        <p className="text-xs text-white/60 mt-0.5">{t('services.editor_help').replace('{n}', String(SERVICES_MAX))}</p>
      </div>

      {!supported ? (
        <p className="text-xs text-white/60">{t('services.unavailable')}</p>
      ) : codes.length === 0 ? (
        <p className="text-xs text-white/60">{t('services.pick_roles_first')}</p>
      ) : (
        <ul className="space-y-2">
          {codes.map((code) => {
            const s = byCode.get(code)
            const on = !!s
            const nameId = `${id}-${code}`
            return (
              <li key={code} className="rounded-xl bg-white/[0.03] border border-white/10 p-3 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <span id={nameId} className="text-sm text-white/90">{t(`services.kind.${code}`)}</span>
                  <Switch on={on} labelledBy={nameId} disabled={!on && full} onToggle={() => update(code, on ? null : {})} />
                </div>
                {s && (
                  <div className="space-y-3">
                    <fieldset>
                      <legend className="text-xs text-white/70 mb-1.5">{t('details.field.turnaround')}</legend>
                      <div className="flex flex-wrap gap-2">
                        {TURNAROUNDS.map((tr: Turnaround) => {
                          const picked = s.turnaround === tr
                          return (
                            <button key={tr} type="button" aria-pressed={picked} onClick={() => update(code, { turnaround: picked ? undefined : tr })} className={chip(picked)}>
                              {t(`details.opt.turnaround.${tr}`)}
                            </button>
                          )
                        })}
                      </div>
                    </fieldset>
                    <div className="flex items-center justify-between gap-3">
                      <span id={`${nameId}-remote`} className="text-xs text-white/70">{t('details.field.remote')}</span>
                      <Switch on={s.remote === true} labelledBy={`${nameId}-remote`} onToggle={() => update(code, { remote: s.remote ? undefined : true })} />
                    </div>
                    <div>
                      <label htmlFor={`${nameId}-note`} className="block text-xs text-white/70 mb-1">{t('services.note_label')}</label>
                      <textarea
                        id={`${nameId}-note`}
                        value={s.note ?? ''}
                        onChange={(e) => update(code, { note: e.target.value.slice(0, SERVICE_NOTE_MAX) })}
                        maxLength={SERVICE_NOTE_MAX}
                        rows={2}
                        dir="auto"
                        placeholder={t(`services.desc.${code}`)}
                        className="input-glass w-full text-sm"
                      />
                      <p className="text-[11px] text-white/45 mt-0.5">{(s.note ?? '').length}/{SERVICE_NOTE_MAX}</p>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
