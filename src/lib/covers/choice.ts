/**
 * src/lib/covers/choice.ts  (v0.11.133 — CV-2)
 *
 * The owner's choice of generated cover lives in two columns added by
 * m031 (OT-18): `songs.cover_style` (one of the nine style keys, NULL =
 * automatic) and `songs.cover_variant` ("shuffle" count, 0 = the song's own
 * cover). The site must keep working before the operator runs m031, so:
 *
 *   - queries that read `*` simply get the columns once they exist;
 *   - queries with an explicit column list go through `withCoverColumns`,
 *     which asks for the columns and, only if PostgREST answers "no such
 *     column", repeats the query without them (one extra request, and
 *     only before m031);
 *   - the forms ask `coverChoiceSupported()` and hide the picker without it.
 *
 * Writes are the owner's only: the columns sit on `songs`, whose RLS lets
 * only the owner update a row.
 */

import { COVER_STYLE_KEYS, type CoverStyle } from './styles'

/** The two columns, ready to append to a select list. */
export const COVER_CHOICE_COLUMNS = 'cover_style, cover_variant'

export interface CoverChoice {
  style: CoverStyle | null
  variant: number
}

export const AUTO_COVER: CoverChoice = { style: null, variant: 0 }

/** Reads the choice off any row (missing columns → automatic). */
export function readCoverChoice(row: { cover_style?: string | null; cover_variant?: number | null } | null | undefined): CoverChoice {
  const raw = row?.cover_style
  const style = typeof raw === 'string' && (COVER_STYLE_KEYS as readonly string[]).includes(raw) ? (raw as CoverStyle) : null
  const v = row?.cover_variant
  const variant = typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0
  return { style, variant }
}

/** What to write to `songs` for a choice (automatic → NULL / 0). */
export function coverChoiceUpdate(choice: CoverChoice): { cover_style: CoverStyle | null; cover_variant: number } {
  return { cover_style: choice.style, cover_variant: choice.style ? Math.max(0, Math.floor(choice.variant)) : 0 }
}

interface PgError { code?: string; message?: string }

/** PostgREST's answer when a selected column does not exist yet. */
export function isMissingCoverColumn(error: unknown): boolean {
  const e = error as PgError | null | undefined
  if (!e) return false
  const msg = e.message ?? ''
  return (e.code === '42703' || e.code === 'PGRST204' || /does not exist|could not find/i.test(msg)) && /cover_(style|variant)/.test(msg)
}

/**
 * Runs `query(extraColumns)` with `, cover_style, cover_variant`; if the
 * columns are missing (m031 not run), runs it again with `''`.
 */
export async function withCoverColumns<R extends { error: unknown }>(query: (extra: string) => PromiseLike<R>): Promise<R> {
  const first = await query(', ' + COVER_CHOICE_COLUMNS)
  if (!first.error || !isMissingCoverColumn(first.error)) return first
  return query('')
}

type SelectClient = { from: (t: string) => { select: (c: string) => { limit: (n: number) => PromiseLike<{ error: unknown }> } } }

/** Is m031 there? (A one-row probe — used by the upload page only.) */
export async function coverChoiceSupported(supabase: unknown): Promise<boolean> {
  try {
    const { error } = await (supabase as SelectClient).from('songs').select(COVER_CHOICE_COLUMNS).limit(1)
    return !error
  } catch {
    return false
  }
}
