/**
 * src/test/monitoring-sanitize.test.ts (v0.11.80)
 *
 * Unit tests for the privacy redaction helpers in
 * `src/lib/monitoring/sanitize.ts`.
 *
 * # The contract being tested
 *
 * The Sentry browser SDK (added in v0.11.80) routes every event
 * through `buildBeforeSendHook()` and every breadcrumb through
 * `buildBeforeBreadcrumbHook()`. Those wrappers in turn invoke
 * `redactObject()`, which walks the payload and replaces values for
 * keys matching any substring in SENSITIVE_KEYS (case-insensitive).
 *
 * The v0.11.80 brief is explicit: "Don't ship lyrics body, Don't
 * ship email, Don't ship phone, no full cookies, no PII beyond
 * userId". This test file pins the contract so a future refactor
 * of the sanitiser can't silently regress.
 *
 * # Why test the sanitiser specifically
 *
 * Privacy leaks are quiet — by the time someone notices, the leaked
 * data is already on a third party's disk. The tests below make a
 * regression visible at PR-review time instead.
 *
 * The redactObject implementation mutates in place; tests assert on
 * the mutated input rather than a returned value.
 */

import { describe, it, expect } from 'vitest'
import {
  isSensitiveKey,
  redactObject,
  buildBeforeSendHook,
  buildBeforeBreadcrumbHook,
} from '@/lib/monitoring/sanitize'
import type { ErrorEvent, Breadcrumb } from '@sentry/nextjs'

describe('isSensitiveKey', () => {
  it.each([
    ['email', true],
    ['userEmail', true],
    ['EMAIL_ADDRESS', true],
    ['primary_email', true],
    ['phone', true],
    ['phoneNumber', true],
    ['lyrics', true],
    ['lyric', true],
    ['songLyrics', true],
    ['password', true],
    ['PASSWORD', true],
    ['accessToken', true],
    ['refresh_token', true],
    ['cookie', true],
    ['Cookie', true],
    ['authorization', true],
    ['x-api-key', true],
    ['apiKey', true],
    ['session', true],
    ['sessionId', true],
    ['secret', true],
  ])('returns true for sensitive key %s', (key, expected) => {
    expect(isSensitiveKey(key)).toBe(expected)
  })

  it.each([
    'id',
    'route',
    'displayName',
    'username',
    'songTitle',
    'genre',
    'createdAt',
    'duration',
    'tags',
    'isPublic',
    'userId', // intentionally NOT in the list — userId is the one
              // PII-equivalent we DO send (the brief says "no PII
              // beyond userId").
  ])('returns false for non-sensitive key %s', (key) => {
    expect(isSensitiveKey(key)).toBe(false)
  })
})

describe('redactObject', () => {
  it('redacts a top-level sensitive string', () => {
    const obj = { email: 'user@example.com', name: 'Alice' }
    redactObject(obj)
    expect(obj.email).toBe('[REDACTED]')
    expect(obj.name).toBe('Alice')
  })

  it('redacts nested sensitive keys', () => {
    const obj = {
      user: { id: 'u_1', email: 'x@y.com', phone: '+972...' },
      song: { title: 'shir', lyrics: 'long content here' },
    }
    redactObject(obj)
    expect(obj.user.id).toBe('u_1')
    expect(obj.user.email).toBe('[REDACTED]')
    expect(obj.user.phone).toBe('[REDACTED]')
    expect(obj.song.title).toBe('shir')
    expect(obj.song.lyrics).toBe('[REDACTED]')
  })

  it('redacts the entire subtree under a sensitive key (not just strings)', () => {
    // Per redactObject's design contract: when a key is sensitive,
    // the value is replaced regardless of type — preventing leaks
    // through nested non-sensitive keys.
    const obj = {
      authorization: { scheme: 'Bearer', token: 'abc.def.ghi' },
    } as Record<string, unknown>
    redactObject(obj)
    expect(obj.authorization).toBe('[REDACTED]')
  })

  it('handles arrays of objects', () => {
    const obj = {
      users: [
        { id: '1', email: 'a@b.com' },
        { id: '2', email: 'c@d.com' },
      ],
    }
    redactObject(obj)
    expect(obj.users[0].id).toBe('1')
    expect(obj.users[0].email).toBe('[REDACTED]')
    expect(obj.users[1].id).toBe('2')
    expect(obj.users[1].email).toBe('[REDACTED]')
  })

  it('is safe on null', () => {
    expect(() => redactObject(null)).not.toThrow()
  })

  it('is safe on primitives', () => {
    expect(() => redactObject(42)).not.toThrow()
    expect(() => redactObject('hello')).not.toThrow()
    expect(() => redactObject(undefined)).not.toThrow()
    expect(() => redactObject(true)).not.toThrow()
  })

  it('does not stack-overflow on circular references', () => {
    type Cycle = { name: string; self?: Cycle }
    const obj: Cycle = { name: 'a' }
    obj.self = obj
    expect(() => redactObject(obj)).not.toThrow()
    expect(obj.name).toBe('a')
  })

  it('bounds recursion at MAX_DEPTH (does not redact very deep keys)', () => {
    // Build a nested chain deeper than the 8-level limit and confirm
    // a deeply-buried sensitive key is NOT processed. This is a
    // performance/safety guard, not a feature — but pinning it
    // prevents accidental depth-limit changes from breaking the
    // circular-reference guard.
    type Node = { child?: Node; email?: string }
    let leaf: Node = { email: 'leaf@example.com' }
    for (let i = 0; i < 15; i++) {
      leaf = { child: leaf }
    }
    redactObject(leaf)
    // Walk back down — find the email
    let cur: Node | undefined = leaf
    while (cur && !cur.email) cur = cur.child
    // The email at depth 15 is beyond the cap; it remains untouched.
    // (If the cap were ever raised above 15, this assertion would
    // need to flip — that's an intentional reminder.)
    expect(cur?.email).toBe('leaf@example.com')
  })
})

describe('buildBeforeSendHook', () => {
  it('strips cookie / authorization request headers', () => {
    const hook = buildBeforeSendHook()
    const event = {
      request: {
        headers: {
          cookie: 'session=abc',
          Cookie: 'duplicate',
          authorization: 'Bearer xyz',
          Authorization: 'Bearer xyz2',
          'set-cookie': 'csrf=def',
          'user-agent': 'Mozilla/5.0',
        },
      },
    } as unknown as ErrorEvent
    const out = hook(event, {})
    expect(out).not.toBeNull()
    const h = out!.request!.headers as Record<string, unknown>
    expect(h['cookie']).toBeUndefined()
    expect(h['Cookie']).toBeUndefined()
    expect(h['authorization']).toBeUndefined()
    expect(h['Authorization']).toBeUndefined()
    expect(h['set-cookie']).toBeUndefined()
    // Non-sensitive header preserved
    expect(h['user-agent']).toBe('Mozilla/5.0')
  })

  it('redacts sensitive keys in event.extra', () => {
    const hook = buildBeforeSendHook()
    const event = {
      extra: {
        userId: 'u_1',
        email: 'a@b.com',
        songLyrics: 'line one\nline two',
      },
    } as unknown as ErrorEvent
    const out = hook(event, {})
    expect(out!.extra!.userId).toBe('u_1')
    expect(out!.extra!.email).toBe('[REDACTED]')
    expect(out!.extra!.songLyrics).toBe('[REDACTED]')
  })

  it('never returns null (sanitise-then-send, not block)', () => {
    const hook = buildBeforeSendHook()
    const event = { exception: { values: [{ type: 'Error' }] } } as ErrorEvent
    expect(hook(event, {})).not.toBeNull()
  })
})

describe('buildBeforeBreadcrumbHook', () => {
  it('redacts sensitive keys inside breadcrumb.data', () => {
    const hook = buildBeforeBreadcrumbHook()
    const bc: Breadcrumb = {
      category: 'fetch',
      data: {
        url: '/api/song/123',
        method: 'POST',
        email: 'leak@example.com',
      },
    }
    const out = hook(bc)
    expect(out).not.toBeNull()
    expect(out!.data!.url).toBe('/api/song/123')
    expect(out!.data!.method).toBe('POST')
    expect(out!.data!.email).toBe('[REDACTED]')
  })

  it('is safe when breadcrumb.data is undefined', () => {
    const hook = buildBeforeBreadcrumbHook()
    const bc: Breadcrumb = { category: 'navigation' }
    expect(() => hook(bc)).not.toThrow()
  })
})
