// ============================================================
// src/lib/usernameChange.ts  (v0.11.143 — U-9 / OT-23)
//
// The database side of choosing an @handle. The pure rules live in
// src/lib/username.ts; this file is only the three round trips:
//
//   getUsernameState()   — has m034 run, and has this member chosen?
//   checkUsernameFree()  — the live "is it taken" check for the field
//   changeMyUsername()   — the change itself, via the RPC
//   resolveOldUsername() — old address -> current handle, for /pro
//
// Same shape as src/lib/profileExtras.ts: every call is on its own and
// `supported` is false while m034 is missing, so a database without the
// migration renders the profile editor exactly as before instead of
// failing the page. Nothing here is a security boundary — every rule is
// re-applied inside `change_my_username()` (db/m034_username_choice.sql).
// ============================================================

import { normalizeUsername, type UsernameError } from '@/lib/username'

// The browser and server Supabase clients share this surface; the query
// builders are loosely typed on purpose, as in rightsRecord.ts.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyClient = { from: (table: string) => any; rpc: (fn: string, args?: never) => any }

/** Why a handle the member typed cannot be used. */
export type UsernameTakenReason = 'taken' | 'reserved' | 'lookalike'

/** Everything the change can be refused for. */
export type UsernameChangeError = UsernameError | UsernameTakenReason | 'cooldown' | 'save'

export interface UsernameState {
  /** False until m034 has run — the @ field and the prompt stay hidden. */
  supported: boolean
  /** True once the member has picked a handle themselves. */
  chosen: boolean
  /** When it was last changed; null = never, so the next change is free. */
  changedAt: string | null
}

interface StateRow {
  username_chosen: boolean | null
  username_changed_at: string | null
}

/**
 * Read in its own query, never inside the main profile SELECT: before
 * m034 the two columns do not exist and the query errors.
 */
export async function getUsernameState(client: AnyClient, profileId: string): Promise<UsernameState> {
  const { data, error } = await client
    .from('profiles')
    .select('username_chosen, username_changed_at')
    .eq('id', profileId)
    .maybeSingle()
  if (error) return { supported: false, chosen: false, changedAt: null }
  const row = data as StateRow | null
  return {
    supported: true,
    chosen: row?.username_chosen === true,
    changedAt: row?.username_changed_at ?? null,
  }
}

/**
 * 'ok' when the handle is free, a reason when it is not, and `null`
 * when the question could not be asked (m034 missing, or offline) — the
 * field then stays neutral rather than claiming the handle is free.
 */
export async function checkUsernameFree(
  client: AnyClient,
  handle: string,
): Promise<'ok' | UsernameTakenReason | null> {
  const { data, error } = await client.rpc('username_available', {
    p_username: normalizeUsername(handle),
  } as never)
  if (error) return null
  const answer = data as string | null
  if (answer === 'ok' || answer === 'taken' || answer === 'reserved' || answer === 'lookalike') {
    return answer
  }
  return null
}

/** The date the cooldown lifts, as the RPC reports it ("…cooldown 2027-01-12"). */
function cooldownDate(message: string): string | null {
  return /username_cooldown\s+(\d{4}-\d{2}-\d{2})/.exec(message)?.[1] ?? null
}

/**
 * The RPC raises a named exception for each rule; the name travels in
 * `error.message`. Mapped back to a code so the UI can show the same
 * sentence it would have shown for a local failure.
 */
function changeError(message: string): UsernameChangeError {
  const m = message.toLowerCase()
  if (m.includes('username_empty')) return 'empty'
  if (m.includes('username_too_short')) return 'too_short'
  if (m.includes('username_too_long')) return 'too_long'
  if (m.includes('username_invalid_chars')) return 'invalid_chars'
  if (m.includes('username_placeholder_shape')) return 'placeholder_shape'
  if (m.includes('username_reserved')) return 'reserved'
  if (m.includes('username_lookalike')) return 'lookalike'
  if (m.includes('username_taken')) return 'taken'
  if (m.includes('username_cooldown')) return 'cooldown'
  return 'save'
}

export interface ChangeResult {
  /** The handle now in force, when it worked. */
  username?: string
  error?: UsernameChangeError
  /** For 'cooldown': the day it lifts, YYYY-MM-DD. */
  until?: string
}

/**
 * Change the signed-in member's handle.
 *
 * `keepRedirect` is the member's own answer to "should the old address
 * still lead here": true forwards it (links already shared keep
 * working), false lets it stop resolving and stores no link back to
 * them. For a member changing a handle that exposed something — an
 * email-derived one, say — forwarding would preserve exactly the
 * connection they asked to break, so this is never decided for them.
 */
export async function changeMyUsername(
  client: AnyClient,
  handle: string,
  keepRedirect: boolean,
): Promise<ChangeResult> {
  const { data, error } = await client.rpc('change_my_username', {
    p_username: normalizeUsername(handle),
    p_keep_redirect: keepRedirect,
  } as never)
  if (error) {
    const code = changeError(error.message ?? '')
    return code === 'cooldown'
      ? { error: code, until: cooldownDate(error.message ?? '') ?? undefined }
      : { error: code }
  }
  return { username: (data as string | null) ?? normalizeUsername(handle) }
}

/**
 * An address that matches no profile -> the handle that replaced it, or
 * null. Used by /pro/[username] in place of a 404 so a link shared
 * before a rename still arrives. Returns null when the member asked not
 * to forward the old address, when somebody else has taken the handle
 * since, and when m034 has not run.
 */
export async function resolveOldUsername(client: AnyClient, handle: string): Promise<string | null> {
  const { data, error } = await client.rpc('resolve_username', {
    p_username: normalizeUsername(handle),
  } as never)
  if (error) return null
  const current = data as string | null
  return current && current !== normalizeUsername(handle) ? current : null
}
