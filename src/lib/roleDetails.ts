import { GENRES, localizeGenre } from '@/lib/constants'
import type { LocaleCode } from '@/i18n/config'
import type { RoleKind } from '@/lib/profileRoles'

/**
 * src/lib/roleDetails.ts  (v0.11.124 — role-based profiles, stage 2a; m028 / OT-15)
 *
 * The professional details a person fills in for their roles — voice
 * type, instruments and level, turnaround, studio, remote work… — saved
 * in `profiles.role_details` (JSONB, m028) and shown as the "facts strip"
 * at the top of the profile.
 *
 * Every field is a switch or a choice between visible options (the
 * operator's rule for questionnaires — no dropdowns, no typed values).
 * Which fields a person is asked depends on their roles (`FIELDS_BY_KIND`,
 * from the approved design's "מה משתנה לפי תפקיד" table).
 *
 * Values are stored as stable codes ('alto', 'week'), never as display
 * text; labels come from the i18n CSV (`details.opt.<field>.<code>`), and
 * styles reuse GENRES / `localizeGenre`. `cleanDetails` keeps only known
 * fields and options, so a hand-edited or stale row can't put junk on a
 * profile. Pure — no I/O.
 */

export const DETAIL_FIELDS = {
  voice: { type: 'one', options: ['soprano', 'mezzo', 'alto', 'tenor', 'baritone', 'bass'] },
  languages: { type: 'many', options: ['he', 'en', 'ar', 'ru', 'fr', 'es', 'other'] },
  venues: { type: 'many', options: ['studio', 'live'] },
  instruments: { type: 'many', options: ['guitar', 'bass', 'drums', 'keys', 'strings', 'winds', 'percussion', 'other'] },
  level: { type: 'one', options: ['basic', 'pro', 'session'] },
  styles: { type: 'many', options: GENRES as readonly string[] },
  lessonFormat: { type: 'one', options: ['in_person', 'remote', 'both'] },
  lessonLevels: { type: 'many', options: ['beginner', 'advanced', 'pro'] },
  workTypes: { type: 'many', options: ['clip', 'cover', 'photo', 'animation', 'branding', 'edit'] },
  bizServices: { type: 'many', options: ['management', 'pr', 'booking', 'distribution', 'rights', 'marketing'] },
  turnaround: { type: 'one', options: ['days', 'week', 'two_weeks', 'month'] },
  revisions: { type: 'one', options: ['1', '2', '3', 'unlimited'] },
  region: { type: 'one', options: ['north', 'haifa', 'sharon', 'center', 'jerusalem', 'south'] },
  remote: { type: 'switch' },
  sessions: { type: 'switch' },
  cowrite: { type: 'switch' },
  remix: { type: 'switch' },
  gigs: { type: 'switch' },
  studio: { type: 'switch' },
} as const satisfies Record<string, { type: 'switch' } | { type: 'one' | 'many'; options: readonly string[] }>

export type DetailField = keyof typeof DETAIL_FIELDS

/** One field's stored value: a code, a list of codes, or a switch that's on. */
export type DetailValue = string | string[] | true
export type RoleDetails = Partial<Record<DetailField, DetailValue>>

/** Asked per role, in this order (the design's facts per role). */
export const FIELDS_BY_KIND: Readonly<Record<RoleKind, readonly DetailField[]>> = {
  singer: ['voice', 'languages', 'venues', 'remote'],
  writer: ['languages', 'styles', 'cowrite'],
  composer: ['styles', 'cowrite'],
  player: ['instruments', 'level', 'sessions', 'remote'],
  dj: ['styles', 'gigs', 'remix'],
  producer: ['turnaround', 'studio', 'region', 'remote'],
  mix: ['turnaround', 'revisions', 'remote'],
  engineer: ['studio', 'region'],
  coach: ['lessonFormat', 'lessonLevels'],
  visual: ['workTypes', 'turnaround', 'remote'],
  business: ['bizServices', 'region'],
}

/** The fields for these roles, main role's first, each once. */
export function fieldsFor(kinds: readonly RoleKind[]): DetailField[] {
  return [...new Set(kinds.flatMap((k) => FIELDS_BY_KIND[k]))]
}

/** At most this many styles / languages / … per field. */
export const MANY_MAX = 6

/** Only known fields and options; empty lists and off switches are dropped. */
export function cleanDetails(raw: unknown): RoleDetails {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: RoleDetails = {}
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!(key in DETAIL_FIELDS)) continue
    const field = key as DetailField
    const def = DETAIL_FIELDS[field]
    if (def.type === 'switch') {
      if (value === true) out[field] = true
    } else if (def.type === 'one') {
      if (typeof value === 'string' && (def.options as readonly string[]).includes(value)) out[field] = value
    } else if (Array.isArray(value)) {
      const kept = [...new Set(value.filter((v): v is string => typeof v === 'string' && (def.options as readonly string[]).includes(v)))]
      if (kept.length) out[field] = kept.slice(0, MANY_MAX)
    }
  }
  return out
}

/** What to save: only the fields asked for these roles (others are dropped). */
export function detailsToSave(details: RoleDetails, kinds: readonly RoleKind[]): RoleDetails | null {
  const asked = new Set(fieldsFor(kinds))
  const kept = cleanDetails(Object.fromEntries(Object.entries(details).filter(([k]) => asked.has(k as DetailField))))
  return Object.keys(kept).length ? kept : null
}

/** A choice's label: styles are genres; everything else is in the CSV. */
export function optionLabel(field: DetailField, code: string, t: (key: string) => string, locale: LocaleCode): string {
  return field === 'styles' ? localizeGenre(code, locale) : t(`details.opt.${field}.${code}`)
}

/**
 * The facts strip: the filled-in fields of these roles, as short texts
 * ("אלט", "הקלטה מרחוק", "זמן עבודה: שבוע"), main role first, at most `max`.
 */
export function detailFacts(
  details: RoleDetails,
  kinds: readonly RoleKind[],
  t: (key: string) => string,
  locale: LocaleCode,
  max = 6,
): string[] {
  const facts: string[] = []
  for (const field of fieldsFor(kinds)) {
    const value = details[field]
    if (value === undefined) continue
    if (value === true) facts.push(t(`details.fact.${field}`))
    else {
      const text = (Array.isArray(value) ? value.slice(0, 3) : [value]).map((c) => optionLabel(field, c, t, locale)).join(' · ')
      const fact = t(`details.fact.${field}`)
      // A "{v}" template frames the value ("זמן עבודה: {v}"); otherwise the value is the fact.
      facts.push(fact.includes('{v}') ? fact.replace('{v}', text) : text)
    }
    if (facts.length >= max) break
  }
  return facts
}
