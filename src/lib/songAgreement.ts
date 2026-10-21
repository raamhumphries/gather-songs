/**
 * src/lib/songAgreement.ts  (v0.11.120 — contract builder K-2, pick #8)
 *
 * The agreement saved on a song (m026: `songs.agreement` JSONB +
 * `songs.agreement_updated_at`). The stored shape is the builder's draft
 * (src/lib/contractBuilder.ts) with a version number; reading goes through
 * `parseDraft`, so anything unknown or out of range falls back to the
 * defaults and a bad row never breaks the page.
 *
 * Only the owner can save (RLS "songs_update_own"); who can read follows
 * the song. Before m026 runs every read reports `supported: false`.
 */
import type { createClient } from '@/lib/sb/server'
import { deriveContractType, parseDraft, type ContractDraft } from '@/lib/contractBuilder'

type Client = Pick<Awaited<ReturnType<typeof createClient>>, 'from'>

export const AGREEMENT_VERSION = 1

export interface StoredAgreement extends ContractDraft { v: number }

/** The draft as stored on the song. */
export function serializeAgreement(draft: ContractDraft): StoredAgreement {
  return { v: AGREEMENT_VERSION, answers: draft.answers, notes: draft.notes, generalNote: draft.generalNote, terms: draft.terms }
}

/** A stored agreement back to a draft; null when there is none. */
export function readAgreement(value: unknown): ContractDraft | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  return parseDraft(JSON.stringify(value))
}

/** True when two drafts say the same thing (for "unsaved changes"). */
export function sameDraft(a: ContractDraft | null, b: ContractDraft | null): boolean {
  if (!a || !b) return a === b
  return JSON.stringify(serializeAgreement(a)) === JSON.stringify(serializeAgreement(b))
}

/**
 * The update that saves a draft on the song. The song's contract type
 * follows the agreement, so the card, the filter and the agreement agree.
 */
export function agreementUpdate(draft: ContractDraft, now = new Date()) {
  return {
    agreement: serializeAgreement(draft),
    agreement_updated_at: now.toISOString(),
    contract_type: deriveContractType(draft.answers),
  }
}

/** The update that removes it (the contract type stays as it is). */
export const AGREEMENT_REMOVE = { agreement: null, agreement_updated_at: null } as const

export interface SongAgreement {
  supported: boolean
  agreement: ContractDraft | null
  updatedAt: string | null
}

export async function getSongAgreement(supabase: Client, songId: string): Promise<SongAgreement> {
  try {
    const { data, error } = await supabase
      .from('songs')
      .select('agreement, agreement_updated_at')
      .eq('id', songId)
      .maybeSingle()
    if (error) return { supported: false, agreement: null, updatedAt: null }
    const row = data as { agreement?: unknown; agreement_updated_at?: string | null } | null
    const agreement = readAgreement(row?.agreement)
    return { supported: true, agreement, updatedAt: agreement ? row?.agreement_updated_at ?? null : null }
  } catch {
    return { supported: false, agreement: null, updatedAt: null }
  }
}


// ─── K-3 (v0.11.121, m027): the partner and their answer ─────

export const RESPONSE_COMMENT_MAX = 500

export interface AgreementPartner { id: string; name: string; username: string | null }

export interface AgreementResponse {
  status: 'approved' | 'comment'
  comment: string | null
  /** The `agreement_updated_at` the partner answered. */
  agreementAt: string
  updatedAt: string | null
}

export interface AgreementParty {
  supported: boolean
  partner: AgreementPartner | null
  /** The partner's answer — only the owner and the partner can read it (RLS). */
  response: AgreementResponse | null
}

const NO_PARTY: AgreementParty = { supported: false, partner: null, response: null }

/** Two timestamps for the same moment (the database and JS write them differently). */
export function sameInstant(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false
  const x = Date.parse(a), y = Date.parse(b)
  return Number.isFinite(x) && x === y
}

/** An answer counts only for the agreement as it is now — an edit cancels it. */
export function responseIsCurrent(r: AgreementResponse | null, agreementUpdatedAt: string | null): boolean {
  return !!r && sameInstant(r.agreementAt, agreementUpdatedAt)
}

export function partnerName(p: { display_name?: string | null; username?: string | null } | null): string {
  return p?.display_name?.trim() || p?.username || ''
}

export async function getAgreementParty(supabase: Client, songId: string): Promise<AgreementParty> {
  try {
    const { data, error } = await supabase.from('songs').select('agreement_partner_id').eq('id', songId).maybeSingle()
    if (error) return NO_PARTY
    const partnerId = (data as { agreement_partner_id?: string | null } | null)?.agreement_partner_id ?? null
    if (!partnerId) return { supported: true, partner: null, response: null }
    const [{ data: prof }, { data: resp }] = await Promise.all([
      supabase.from('profiles').select('id, username, display_name').eq('id', partnerId).maybeSingle(),
      supabase.from('song_agreement_responses').select('status, comment, agreement_at, updated_at').eq('song_id', songId).eq('user_id', partnerId).maybeSingle(),
    ])
    const p = prof as { id: string; username: string | null; display_name: string | null } | null
    const r = resp as { status: string; comment: string | null; agreement_at: string; updated_at: string | null } | null
    return {
      supported: true,
      partner: p ? { id: p.id, name: partnerName(p), username: p.username } : { id: partnerId, name: '', username: null },
      response: r && (r.status === 'approved' || r.status === 'comment')
        ? { status: r.status, comment: r.comment?.trim() || null, agreementAt: r.agreement_at, updatedAt: r.updated_at }
        : null,
    }
  } catch {
    return NO_PARTY
  }
}

/** The row the partner writes: approve (an optional note) or a comment. */
export function responseRow(songId: string, userId: string, agreementAt: string, status: 'approved' | 'comment', comment = '') {
  return {
    song_id: songId,
    user_id: userId,
    status,
    comment: comment.trim().slice(0, RESPONSE_COMMENT_MAX) || null,
    agreement_at: agreementAt,
  }
}
