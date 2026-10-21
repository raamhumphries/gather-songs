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

