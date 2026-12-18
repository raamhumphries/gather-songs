/**
 * src/test/follow.test.ts  (v0.11.148 — CRS-1, m036 / OT-27)
 *
 * The follow feature's rules, without a database:
 *   - src/lib/follow.ts — reading follow_stats, the tab, the labels, and
 *     the queries it builds (one `!inner` query for "people I follow",
 *     never an id list; a bounded follow-back lookup);
 *   - db/m036_user_follows.sql — what its policies, function and trigger
 *     say (the operator's decisions F-A / F-B in docs/design/follow.md).
 * The generic migration rules (idempotency, grants, SECURITY DEFINER
 * triggers) are checked by their own tests over every db/m*.sql.
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  FOLLOWING_EMBED,
  FOLLOWING_FILTER_PATH,
  FOLLOW_PAGE_SIZE,
  NO_FOLLOW,
  followCountLabel,
  getFollowList,
  getFollowStats,
  getFollowingSongs,
  parseFollowTab,
  readFollowStats,
} from '@/lib/follow'

describe('readFollowStats', () => {
  it('any error → not supported (m036 not run yet)', () => {
    expect(readFollowStats(null, { code: '42883' })).toEqual(NO_FOLLOW)
  })

  it('reads the first row of the function result', () => {
    expect(readFollowStats([{ followers_count: 12, following_count: 30, i_follow: true }], null))
      .toEqual({ supported: true, followers: 12, following: 30, iFollow: true })
  })

  it('cleans odd values: negatives / NaN → 0, anything but true → not following', () => {
    expect(readFollowStats({ followers_count: -1, following_count: Number.NaN, i_follow: 'yes' }, null))
      .toEqual({ supported: true, followers: 0, following: 0, iFollow: false })
  })

  it('no row → not supported', () => {
    expect(readFollowStats([], null)).toEqual(NO_FOLLOW)
  })
})

describe('getFollowStats', () => {
  it('calls follow_stats with the profile id', async () => {
    const calls: unknown[] = []
    const client = { rpc: async (...args: unknown[]) => { calls.push(args); return { data: [{ followers_count: 2, following_count: 1, i_follow: false }], error: null } } }
    const stats = await getFollowStats(client as never, 'p1')
    expect(calls).toEqual([['follow_stats', { p_profile: 'p1' }]])
    expect(stats).toEqual({ supported: true, followers: 2, following: 1, iFollow: false })
  })

  it('a thrown error is "not supported", not a crash', async () => {
    const client = { rpc: async () => { throw new Error('network') } }
    expect(await getFollowStats(client as never, 'p1')).toEqual(NO_FOLLOW)
  })
})

describe('parseFollowTab', () => {
  it('only "followers" switches the tab', () => {
    expect(parseFollowTab(undefined)).toBe('following')
    expect(parseFollowTab('followers')).toBe('followers')
    expect(parseFollowTab(['followers', 'x'])).toBe('followers')
    expect(parseFollowTab('anything')).toBe('following')
  })
})

describe('followCountLabel', () => {
  const t = (key: string) => key + ':{n}'
  it('picks the one / many form', () => {
    expect(followCountLabel('followers', 1, t)).toBe('follow.followers_one:1')
    expect(followCountLabel('followers', 5, t)).toBe('follow.followers_many:5')
    expect(followCountLabel('following', 1, t)).toBe('follow.following_one:1')
    expect(followCountLabel('following', 0, t)).toBe('follow.following_many:0')
  })
})

/** A fake supabase-js query builder that records every call. */
function recorder(result: { data: unknown; error?: unknown; count?: number }) {
  const calls: [string, unknown[]][] = []
  const builder: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'in', 'order', 'range', 'limit', 'not']) {
    builder[m] = (...args: unknown[]) => { calls.push([m, args]); return builder }
  }
  builder.then = (resolve: (v: unknown) => unknown) => resolve({ error: null, count: undefined, ...result })
  return { calls, from: (table: string) => { calls.push(['from', [table]]); return builder } }
}

describe('"people I follow" songs — one query, no id list (§0.11.138-A)', () => {
  it('the embed and the filter path name the same aliases', () => {
    const [gate, followers, column] = FOLLOWING_FILTER_PATH.split('.')
    expect(FOLLOWING_EMBED.startsWith(`${gate}:profiles!owner_id!inner(`)).toBe(true)
    expect(FOLLOWING_EMBED).toContain(`${followers}:user_follows!followee_id!inner(${column})`)
  })

  it('getFollowingSongs filters public songs through the embed, newest first', async () => {
    const rec = recorder({ data: [{ id: 's1', title: 'שיר', cover_url: null, genre: 'פופ', profiles: { username: 'noa', display_name: 'נועה' } }] })
    const songs = await getFollowingSongs(rec as never, 'me', 6)
    expect(songs).toEqual([{ id: 's1', title: 'שיר', coverUrl: null, byline: 'נועה', genre: 'פופ', coverStyle: null, coverVariant: 0 }])
    const select = rec.calls.find(([m]) => m === 'select')![1][0] as string
    expect(select).toContain(FOLLOWING_EMBED)
    expect(rec.calls).toContainEqual(['eq', ['is_public', true]])
    expect(rec.calls).toContainEqual(['eq', [FOLLOWING_FILTER_PATH, 'me']])
    expect(rec.calls).toContainEqual(['limit', [6]])
    expect(rec.calls.some(([m]) => m === 'in')).toBe(false)
  })

  it('an error is an empty list', async () => {
    const rec = recorder({ data: null, error: { code: '42P01' } })
    expect(await getFollowingSongs(rec as never, 'me')).toEqual([])
  })
})

describe('getFollowList', () => {
  const person = (id: string) => ({ created_at: '2026-12-18T10:00:00Z', person: { id, username: id, display_name: null, avatar_url: null } })

  it('"I follow": my rows as follower, the person through followee_id, paged', async () => {
    const rec = recorder({ data: [person('a')], count: 1 })
    const { people, total } = await getFollowList(rec as never, 'me', 'following', 2)
    expect(rec.calls).toContainEqual(['from', ['user_follows']])
    expect((rec.calls.find(([m]) => m === 'select')![1][0] as string)).toContain('profiles!followee_id!inner')
    expect(rec.calls).toContainEqual(['eq', ['follower_id', 'me']])
    expect(rec.calls).toContainEqual(['range', [FOLLOW_PAGE_SIZE, 2 * FOLLOW_PAGE_SIZE - 1]])
    expect(people).toEqual([{ id: 'a', username: 'a', displayName: 'a', avatarUrl: null, since: '2026-12-18T10:00:00Z', iFollow: true }])
    expect(total).toBe(1)
  })

  it('"Following me": my rows as followee, then ONE bounded follow-back lookup for this page', async () => {
    const rec = recorder({ data: [person('a'), person('b')], count: 2 })
    await getFollowList(rec as never, 'me', 'followers', 1)
    expect((rec.calls.find(([m]) => m === 'select')![1][0] as string)).toContain('profiles!follower_id!inner')
    expect(rec.calls).toContainEqual(['eq', ['followee_id', 'me']])
    expect(rec.calls).toContainEqual(['in', ['followee_id', ['a', 'b']]])
  })
})

describe('db/m036_user_follows.sql', () => {
  const sql = readFileSync(path.resolve(__dirname, '../../db/m036_user_follows.sql'), 'utf-8').replace(/--.*$/gm, '')
  const policy = (name: string) => sql.match(new RegExp(`CREATE POLICY "${name}"[\\s\\S]*?;`))?.[0] ?? ''

  it('one row per pair, no self-follow, gone with either profile', () => {
    expect(sql).toMatch(/PRIMARY KEY \(follower_id, followee_id\)/)
    expect(sql).toMatch(/CHECK \(follower_id <> followee_id\)/)
    expect(sql.match(/REFERENCES public\.profiles\(id\) ON DELETE CASCADE/g)?.length).toBe(2)
  })

  it('F-A: the lists are private — read only rows I am in', () => {
    expect(policy('user_follows_select_own')).toMatch(/USING \(follower_id = auth\.uid\(\) OR followee_id = auth\.uid\(\)\)/)
  })

  it('follow and unfollow only as yourself; nothing to update', () => {
    expect(policy('user_follows_insert_own')).toMatch(/WITH CHECK \(auth\.uid\(\) IS NOT NULL AND follower_id = auth\.uid\(\)\)/)
    expect(policy('user_follows_delete_own')).toMatch(/USING \(follower_id = auth\.uid\(\)\)/)
    expect(sql).not.toMatch(/ON public\.user_follows FOR UPDATE/)
    expect(sql).not.toMatch(/GRANT[^;]*ON public\.user_follows TO anon/)
  })

  it('the numbers come from a SECURITY DEFINER function anyone may call — not columns on profiles', () => {
    const fn = sql.match(/CREATE OR REPLACE FUNCTION public\.follow_stats[\s\S]*?\$\$;/)?.[0] ?? ''
    expect(fn).toMatch(/SECURITY DEFINER/)
    expect(fn).toMatch(/SET search_path = public, pg_temp/)
    expect(fn).toMatch(/RETURNS TABLE \(followers_count INTEGER, following_count INTEGER, i_follow BOOLEAN\)/)
    expect(sql).toMatch(/GRANT EXECUTE ON FUNCTION public\.follow_stats\(UUID\) TO anon/)
    expect(sql).not.toMatch(/ALTER TABLE public\.profiles/)
  })

  it('the notification: one per pair in 7 days, and a failure never undoes the follow', () => {
    const fn = sql.match(/CREATE OR REPLACE FUNCTION public\.notify_new_follower[\s\S]*?\$\$;/)?.[0] ?? ''
    expect(fn).toMatch(/n\.reference_id = NEW\.follower_id/)
    expect(fn).toMatch(/INTERVAL '7 days'/)
    expect(fn).toMatch(/'new_follower'/)
    expect(fn).toMatch(/EXCEPTION\s+WHEN OTHERS THEN[\s\S]*RETURN NEW/)
    expect(sql).toMatch(/AFTER INSERT ON public\.user_follows/)
  })

  it('F-B: no notification on new songs (nothing touches songs)', () => {
    expect(sql).not.toMatch(/ON public\.songs/)
  })

  it('the enum value is added outside the transaction', () => {
    const begin = sql.indexOf('BEGIN;')
    const alter = sql.indexOf("ADD VALUE IF NOT EXISTS 'new_follower'")
    expect(alter).toBeGreaterThan(-1)
    expect(alter).toBeLessThan(begin)
  })
})
