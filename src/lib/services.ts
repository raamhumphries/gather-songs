import type { RoleKind } from '@/lib/profileRoles'

/**
 * src/lib/services.ts  (v0.11.126 — role-based profiles, stage 2b / P-3)
 *
 * The services a person offers — the service page of the approved design
 * (https://claude.ai/artifact/FhF34MAP52MLHUPduBi4qR, "מה אני עושה"):
 * cards with a title, a line, and the turnaround. Saved in
 * `profiles.services` (JSONB list, m028 / OT-15 — no new SQL).
 *
 * Same rules as the professional details (roleDetails.ts): every choice is
 * a visible option or a switch, stored as a stable code; free text only in
 * the note. `cleanServices` keeps only known codes, so a hand-edited row
 * can't put junk on a profile. Which services a person may list depends
 * on their roles (`SERVICES_BY_KIND`).
 *
 * "Request a quote" (`quoteMessage`) turns a few visible choices and a note
 * into a message draft — the visitor still reads and sends it in the inbox.
 * Pure — no I/O.
 */

export const SERVICES_BY_KIND: Readonly<Record<RoleKind, readonly string[]>> = {
  singer: ['session_vocals', 'backing_vocals', 'topline'],
  writer: ['lyrics_writing', 'lyrics_editing'],
  composer: ['composing', 'film_scoring'],
  player: ['session_playing', 'live_backing'],
  dj: ['remix', 'dj_set'],
  producer: ['production', 'arrangement', 'beats'],
  mix: ['mixing', 'mastering'],
  engineer: ['recording', 'studio_rental'],
  coach: ['vocal_lessons', 'recording_coaching'],
  visual: ['music_video', 'cover_art', 'photo_shoot', 'animation', 'artist_branding', 'video_edit'],
  business: ['management', 'pr', 'booking', 'distribution', 'rights', 'marketing'],
}

const ALL_CODES = new Set(Object.values(SERVICES_BY_KIND).flat())

export const TURNAROUNDS = ['days', 'week', 'two_weeks', 'month'] as const
export type Turnaround = (typeof TURNAROUNDS)[number]

export const SERVICES_MAX = 8
export const SERVICE_NOTE_MAX = 200

export interface Service {
  code: string
  turnaround?: Turnaround
  remote?: true
  note?: string
}

/** The service codes for these roles, main role's first, each once. */
export function servicesFor(kinds: readonly RoleKind[]): string[] {
  return [...new Set(kinds.flatMap((k) => SERVICES_BY_KIND[k]))]
}

/** Only known codes (each once), known turnarounds, a note ≤ 200; at most 8. */
export function cleanServices(raw: unknown): Service[] {
  if (!Array.isArray(raw)) return []
  const out: Service[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const r = item as Record<string, unknown>
    if (typeof r.code !== 'string' || !ALL_CODES.has(r.code) || seen.has(r.code)) continue
    seen.add(r.code)
    const s: Service = { code: r.code }
    if (typeof r.turnaround === 'string' && (TURNAROUNDS as readonly string[]).includes(r.turnaround)) {
      s.turnaround = r.turnaround as Turnaround
    }
    if (r.remote === true) s.remote = true
    if (typeof r.note === 'string' && r.note.trim()) s.note = r.note.trim().slice(0, SERVICE_NOTE_MAX)
    out.push(s)
    if (out.length === SERVICES_MAX) break
  }
  return out
}

/** What to save: only services of the person's roles; null when none. */
export function servicesToSave(services: Service[], kinds: readonly RoleKind[]): Service[] | null {
  const allowed = new Set(servicesFor(kinds))
  const kept = cleanServices(services.filter((s) => allowed.has(s.code)))
  return kept.length ? kept : null
}

/** "Request a quote" — the visible choices. */
export const QUOTE_WHEN = ['asap', 'month', 'flexible'] as const
export const QUOTE_HAVE = ['lyrics', 'melody', 'demo', 'stems', 'references'] as const
export type QuoteWhen = (typeof QUOTE_WHEN)[number]
export type QuoteHave = (typeof QUOTE_HAVE)[number]
export const QUOTE_NOTE_MAX = 500

export interface QuoteAnswers {
  code: string | null
  when: QuoteWhen | null
  have: QuoteHave[]
  note: string
}

/**
 * The message the visitor starts with — written out in their language, one
 * line per answer, only the answered ones. `t` is the viewer's dictionary.
 */
export function quoteMessage(a: QuoteAnswers, t: (key: string) => string): string {
  const lines = [
    a.code ? t('quote.msg.service').replace('{v}', t(`services.kind.${a.code}`)) : t('quote.msg.hello'),
  ]
  if (a.when) lines.push(t('quote.msg.when').replace('{v}', t(`quote.when.${a.when}`)))
  if (a.have.length) lines.push(t('quote.msg.have').replace('{v}', a.have.map((h) => t(`quote.have.${h}`)).join(', ')))
  const note = a.note.trim().slice(0, QUOTE_NOTE_MAX)
  if (note) lines.push('', note)
  lines.push('', t('quote.msg.footer'))
  return lines.join('\n')
}

/** The inbox link that opens the conversation with the draft filled in. */
export function quoteHref(profileId: string, message: string): string {
  return `/inbox?to=${encodeURIComponent(profileId)}&text=${encodeURIComponent(message)}`
}

/** A `?text=` draft from the URL: a string, trimmed, at most 2000 characters. */
export function draftFromParam(raw: string | string[] | undefined): string {
  const v = Array.isArray(raw) ? raw[0] : raw
  return typeof v === 'string' ? v.trim().slice(0, 2000) : ''
}
