/**
 * src/test/username-change.test.ts  (v0.11.143 — U-9)
 *
 * Pins `src/lib/usernameChange.ts`: the round trips are stubbed, so
 * what is actually under test is the part that has to be right without
 * a database —
 *   • a named exception from `change_my_username()` becomes the code the
 *     UI shows (the RPC raises `username_taken`, the member reads "that
 *     handle is taken");
 *   • the cooldown date is lifted out of the message;
 *   • a missing m034 reads as "not supported" / "unknown" rather than as
 *     "this handle is free", which would invite a save that then fails.
 */

import { describe, it, expect } from 'vitest'
import {
  getUsernameState,
  checkUsernameFree,
  changeMyUsername,
  resolveOldUsername,
} from '@/lib/usernameChange'

/** Enough of the Supabase surface for these four functions. */
function stub(opts: {
  rpc?: { data?: unknown; error?: { message: string } | null }
  row?: { data?: unknown; error?: { message: string } | null }
}) {
  const calls: { fn: string; args: unknown }[] = []
  const client = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => opts.row ?? { data: null, error: null },
        }),
      }),
    }),
    rpc: async (fn: string, args: unknown) => {
      calls.push({ fn, args })
      return opts.rpc ?? { data: null, error: null }
    },
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { client: client as any, calls }
}

describe('getUsernameState', () => {
  it('reads the two columns', async () => {
    const { client } = stub({ row: { data: { username_chosen: true, username_changed_at: '2026-12-01T00:00:00Z' } } })
    expect(await getUsernameState(client, 'me')).toEqual({
      supported: true,
      chosen: true,
      changedAt: '2026-12-01T00:00:00Z',
    })
  })

  it('reports "not supported" when m034 has not run', async () => {
    const { client } = stub({ row: { data: null, error: { message: 'column profiles.username_chosen does not exist' } } })
    expect(await getUsernameState(client, 'me')).toEqual({
      supported: false,
      chosen: false,
      changedAt: null,
    })
  })

  it('treats a row without the flag as not chosen', async () => {
    const { client } = stub({ row: { data: { username_chosen: null, username_changed_at: null } } })
    const state = await getUsernameState(client, 'me')
    expect(state.supported).toBe(true)
    expect(state.chosen).toBe(false)
  })
})

describe('checkUsernameFree', () => {
  it('passes the normalised handle to the RPC', async () => {
    const { client, calls } = stub({ rpc: { data: 'ok' } })
    expect(await checkUsernameFree(client, '  @Noa_B ')).toBe('ok')
    expect(calls[0]).toEqual({ fn: 'username_available', args: { p_username: 'noa_b' } })
  })

  it('returns each refusal the function can give', async () => {
    for (const answer of ['taken', 'reserved', 'lookalike'] as const) {
      const { client } = stub({ rpc: { data: answer } })
      expect(await checkUsernameFree(client, 'noa')).toBe(answer)
    }
  })

  it('answers null — never "free" — when it could not ask', async () => {
    const { client } = stub({ rpc: { data: null, error: { message: 'function does not exist' } } })
    expect(await checkUsernameFree(client, 'noa')).toBeNull()
  })

  it('answers null on a reply it does not recognise', async () => {
    const { client } = stub({ rpc: { data: 'something-else' } })
    expect(await checkUsernameFree(client, 'noa')).toBeNull()
  })
})

describe('changeMyUsername', () => {
  it('sends the handle and the forwarding choice', async () => {
    const { client, calls } = stub({ rpc: { data: 'noa' } })
    expect(await changeMyUsername(client, '@Noa', false)).toEqual({ username: 'noa' })
    expect(calls[0].args).toEqual({ p_username: 'noa', p_keep_redirect: false })
  })

  it('maps every named exception to its code', async () => {
    const cases: [string, string][] = [
      ['username_empty', 'empty'],
      ['username_too_short', 'too_short'],
      ['username_too_long', 'too_long'],
      ['username_invalid_chars', 'invalid_chars'],
      ['username_placeholder_shape', 'placeholder_shape'],
      ['username_reserved', 'reserved'],
      ['username_lookalike', 'lookalike'],
      ['username_taken', 'taken'],
    ]
    for (const [raised, code] of cases) {
      const { client } = stub({ rpc: { data: null, error: { message: raised } } })
      expect((await changeMyUsername(client, 'noa', true)).error).toBe(code)
    }
  })

  it('lifts the date out of the cooldown message', async () => {
    const { client } = stub({ rpc: { data: null, error: { message: 'username_cooldown 2027-01-12' } } })
    expect(await changeMyUsername(client, 'noa', true)).toEqual({ error: 'cooldown', until: '2027-01-12' })
  })

  it('falls back to a generic save failure on anything else', async () => {
    const { client } = stub({ rpc: { data: null, error: { message: 'could not serialize access' } } })
    expect((await changeMyUsername(client, 'noa', true)).error).toBe('save')
  })

  it('does not confuse the lookalike refusal with "taken"', async () => {
    const { client } = stub({ rpc: { data: null, error: { message: 'username_lookalike' } } })
    expect((await changeMyUsername(client, 'noa', true)).error).toBe('lookalike')
  })
})

describe('resolveOldUsername', () => {
  it('returns the handle that replaced the old address', async () => {
    const { client, calls } = stub({ rpc: { data: 'noa_shir' } })
    expect(await resolveOldUsername(client, 'dana_levi')).toBe('noa_shir')
    expect(calls[0]).toEqual({ fn: 'resolve_username', args: { p_username: 'dana_levi' } })
  })

  it('returns null for a genuine 404', async () => {
    const { client } = stub({ rpc: { data: null } })
    expect(await resolveOldUsername(client, 'nobody')).toBeNull()
  })

  it('never forwards an address to itself', async () => {
    const { client } = stub({ rpc: { data: 'dana' } })
    expect(await resolveOldUsername(client, '@Dana')).toBeNull()
  })

  it('returns null before m034 has run', async () => {
    const { client } = stub({ rpc: { data: null, error: { message: 'function public.resolve_username does not exist' } } })
    expect(await resolveOldUsername(client, 'dana')).toBeNull()
  })
})
